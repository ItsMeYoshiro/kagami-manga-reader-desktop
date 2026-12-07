import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { useSources } from '@/lib/queries'
import { limitSearch } from '@/lib/concurrency'
import { SEARCH_SOURCE_MUTATION } from '@/lib/gql/operations/sources'
import { FETCH_MANGA_AND_CHAPTERS_MUTATION, MANGA_DETAIL_QUERY } from '@/lib/gql/operations/manga'
import { SET_IN_LIBRARY_MUTATION } from '@/lib/gql/operations/library'
import { SAVE_PROGRESS_MUTATION } from '@/lib/gql/operations/reader'
import { COPY_READ_CHAPTERS_MUTATION, LIBRARY_SOURCES_QUERY } from '@/lib/gql/operations/migration'
import { UPDATE_MANGA_CATEGORIES_MUTATION } from '@/lib/gql/operations/categories'
import type {
  LibrarySourcesQuery,
  MangaDetailQuery,
  SearchSourceMutation,
} from '@/lib/gql/generated/graphql'
import { matchChapterProgress } from '@/lib/sources/unified'
import {
  extractFallbackQuery,
  inferDefaultMigrationLang,
  mergeMigrationCandidates,
  prioritizeMigrationSources,
  type RankedMigrationCandidate,
} from '@/lib/sources/migrationMatch'
import { Button, Chip, SearchField } from '@/components/ui'
import { useLanguage } from '@/lib/i18n'
import { errorMessage } from '@/lib/format'

type Manga = NonNullable<MangaDetailQuery['manga']>

/** How many sources one search asks. Each is a trip to someone's website. */
const MAX_SOURCES = 25
/** Cap per-source wait so one dead or rate-limited site never stalls the rest. */
const SOURCE_TIMEOUT_MS = 12_000

/**
 * Carries a title's progress over to the same title on another source, for
 * when the one it came from has gone quiet or died.
 *
 * A copy, not a move: the original stays in the library, untouched, until
 * the user removes it. Chapters are paired by number (or, for specials, by
 * name), never by position in the list -- one missing chapter on either side
 * would otherwise shift every mark after it onto the wrong chapter.
 */
export function SourceMigration({ manga }: { manga: Manga }): React.ReactNode {
  const { t, tp } = useLanguage()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: sources } = useSources()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState(manga.title)
  const [langOverride, setLangOverride] = useState<string | null>(null)
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [candidates, setCandidates] = useState<RankedMigrationCandidate[]>([])
  const [failed, setFailed] = useState(0)
  const [selected, setSelected] = useState<RankedMigrationCandidate | null>(null)
  const [target, setTarget] = useState<Manga | null>(null)
  const [loadingTarget, setLoadingTarget] = useState(false)
  const [copying, setCopying] = useState(false)
  const [error, setError] = useState('')

  // Generation counter + AbortController: stopping or starting a fresh search
  // aborts in-flight HTTP requests and ignores late responses.
  const searchRun = useRef(0)
  const searchAbort = useRef<AbortController | null>(null)

  const librarySources = useQuery({
    queryKey: ['library-sources'],
    queryFn: () => request<LibrarySourcesQuery>(LIBRARY_SOURCES_QUERY),
    enabled: open,
    staleTime: 60_000,
  })

  useEffect(() => {
    setQuery(manga.title)
    setLangOverride(null)
    setCandidates([])
    setSelected(null)
    setTarget(null)
    setSearched(false)
    setFailed(0)
    setError('')
    searchRun.current += 1
    searchAbort.current?.abort()
    searchAbort.current = null
    setSearching(false)
  }, [manga.id, manga.title])

  useEffect(() => () => {
    searchRun.current += 1
    searchAbort.current?.abort()
    searchAbort.current = null
  }, [])

  const allSources = sources?.sources.nodes ?? []
  const currentSource = allSources.find((s) => s.id === manga.source?.id)

  const sourceUsage = useMemo(() => {
    const counts = new Map<string, number>()
    for (const node of librarySources.data?.mangas.nodes ?? []) {
      counts.set(node.sourceId, (counts.get(node.sourceId) ?? 0) + 1)
    }
    return counts
  }, [librarySources.data])

  const defaultLang = useMemo(() => {
    const langById = new Map(allSources.map((s) => [s.id, s.lang]))
    const libraryLangs = (librarySources.data?.mangas.nodes ?? []).map((n) =>
      langById.get(n.sourceId),
    )
    return inferDefaultMigrationLang(currentSource?.lang, libraryLangs)
  }, [allSources, currentSource?.lang, librarySources.data])

  const targetLang = langOverride ?? defaultLang

  const availableLangs = useMemo(() => {
    const langs = new Set<string>()
    for (const s of allSources) {
      if (s.id !== '0' && s.id !== manga.source?.id && s.lang && s.lang !== 'all') {
        langs.add(s.lang)
      }
    }
    return [...langs].sort()
  }, [allSources, manga.source?.id])

  const fallbackQuery = useMemo(() => extractFallbackQuery(manga.title), [manga.title])

  const stopSearch = (): void => {
    searchRun.current += 1
    searchAbort.current?.abort()
    searchAbort.current = null
    setSearching(false)
  }

  const search = async (overrideQuery?: string): Promise<void> => {
    const activeQuery = (overrideQuery ?? query).trim()
    if (!activeQuery) return
    if (overrideQuery !== undefined) setQuery(overrideQuery)

    const runId = ++searchRun.current
    searchAbort.current?.abort()
    const runController = new AbortController()
    searchAbort.current = runController
    setSearching(true)
    setSearched(false)
    setError('')
    setSelected(null)
    setTarget(null)
    setCandidates([])
    setFailed(0)

    const others = prioritizeMigrationSources(allSources, {
      currentSourceId: manga.source?.id,
      targetLang,
      sourceUsage,
      maxSources: MAX_SOURCES,
    })

    if (others.length === 0) {
      setProgress({ done: 0, total: 0 })
      setSearching(false)
      setSearched(true)
      return
    }

    setProgress({ done: 0, total: others.length })

    try {
      await Promise.all(
        others.map((source) =>
          limitSearch(async () => {
            if (searchRun.current !== runId || runController.signal.aborted) return
            const sourceController = new AbortController()
            const onRunAbort = (): void => sourceController.abort()
            runController.signal.addEventListener('abort', onRunAbort, { once: true })
            const timer = setTimeout(() => sourceController.abort(), SOURCE_TIMEOUT_MS)
            try {
              const result = await request<SearchSourceMutation>(
                SEARCH_SOURCE_MUTATION,
                {
                  source: source.id,
                  query: activeQuery,
                  page: 1,
                },
                sourceController.signal,
              )
              if (searchRun.current !== runId) return
              const hits = (result.fetchSourceManga?.mangas ?? []).slice(0, 8).map((hit) => ({
                id: hit.id,
                title: hit.title,
                sourceId: source.id,
                sourceName: source.displayName,
              }))
              if (hits.length > 0) {
                setCandidates((prev) =>
                  mergeMigrationCandidates(prev, hits, activeQuery, sourceUsage),
                )
              }
            } catch {
              if (searchRun.current !== runId) return
              setFailed((n) => n + 1)
            } finally {
              clearTimeout(timer)
              runController.signal.removeEventListener('abort', onRunAbort)
              if (searchRun.current === runId) {
                setProgress((p) => ({ ...p, done: p.done + 1 }))
              }
            }
          }),
        ),
      )
    } catch (cause) {
      if (searchRun.current === runId) setError(errorMessage(cause))
    } finally {
      if (searchRun.current === runId) {
        setSearching(false)
        setSearched(true)
      }
    }
  }

  const select = async (candidate: RankedMigrationCandidate): Promise<void> => {
    // Picking a candidate while slow sources are still finishing stops them cleanly.
    stopSearch()
    setSelected(candidate)
    setTarget(null)
    setLoadingTarget(true)
    setError('')
    try {
      let detail = await request<MangaDetailQuery>(MANGA_DETAIL_QUERY, { id: candidate.id })
      // A search hit has no chapter list until someone asks the source for it.
      if (!detail.manga?.initialized || detail.manga.chapters.nodes.length === 0) {
        await request(FETCH_MANGA_AND_CHAPTERS_MUTATION, { id: candidate.id })
        detail = await request<MangaDetailQuery>(MANGA_DETAIL_QUERY, { id: candidate.id })
      }
      if (!detail.manga) throw new Error(t('migration.missing'))
      setTarget(detail.manga)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setLoadingTarget(false)
    }
  }

  const pairs = target ? matchChapterProgress(manga.chapters.nodes, target.chapters.nodes) : []
  const readPairs = pairs.filter(({ from, to }) => from.isRead && !to.isRead)
  const partialPairs = pairs.filter(
    ({ from, to }) => !from.isRead && !to.isRead && from.lastPageRead > 0,
  )
  const progressed = manga.chapters.nodes.filter((c) => c.isRead || c.lastPageRead > 0).length

  const copy = async (): Promise<void> => {
    if (!target) return
    setCopying(true)
    setError('')
    try {
      // Each step is safe to repeat, so a failure halfway can simply be retried.
      await request(SET_IN_LIBRARY_MUTATION, { id: target.id, inLibrary: true })
      const categories = manga.categories.nodes.map((c) => c.id)
      if (categories.length > 0) {
        await request(UPDATE_MANGA_CATEGORIES_MUTATION, { id: target.id, add: categories, remove: [] })
      }
      if (readPairs.length > 0) {
        await request(COPY_READ_CHAPTERS_MUTATION, { ids: readPairs.map(({ to }) => to.id) })
      }
      for (const { from, to } of partialPairs) {
        const pages = to.pageCount ?? 0
        const last = pages > 0 ? Math.min(from.lastPageRead, pages - 1) : from.lastPageRead
        await request(SAVE_PROGRESS_MUTATION, {
          id: to.id,
          lastPageRead: Math.max(to.lastPageRead, last),
          isRead: null,
        })
      }
      void qc.invalidateQueries({ queryKey: ['library'] })
      void qc.invalidateQueries({ queryKey: ['manga', target.id] })
      navigate(`/manga/${target.id}`)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setCopying(false)
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="mt-3 text-xs font-medium text-txt3 transition hover:text-accent"
      >
        {t('migration.open')}
      </button>
    )
  }

  const busy = loadingTarget || copying

  return (
    <div className="mt-4 max-w-xl space-y-3 rounded-card bg-raised p-4 text-xs">
      <p className="leading-relaxed text-txt2">{t('migration.hint')}</p>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          void search()
        }}
        className="flex flex-wrap items-center gap-2"
      >
        <SearchField
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          disabled={copying}
          placeholder={t('migration.queryPlaceholder')}
          aria-label={t('migration.queryPlaceholder')}
          className="min-w-44 flex-1 py-1.5 text-xs"
        />

        {availableLangs.length > 1 ? (
          <select
            value={targetLang}
            disabled={searching || copying}
            onChange={(e) => setLangOverride(e.target.value)}
            aria-label={t('migration.language')}
            className="rounded-full bg-bg/70 px-3 py-1.5 text-xs text-txt2 outline-none ring-1 ring-inset ring-line transition hover:bg-raised2 focus:ring-accent/60"
          >
            <option value="all" className="bg-raised text-txt">
              {t('migration.allLanguages')}
            </option>
            {availableLangs.map((lang) => (
              <option key={lang} value={lang} className="bg-raised text-txt">
                {lang.toUpperCase()}
              </option>
            ))}
          </select>
        ) : null}

        {searching ? (
          <Button type="button" small tone="danger" onClick={stopSearch}>
            {t('migration.stop')}
          </Button>
        ) : (
          <Button type="submit" small tone="neutral" disabled={busy || !query.trim()}>
            {t('migration.find')}
          </Button>
        )}

        <Button
          type="button"
          small
          tone="ghost"
          disabled={copying}
          onClick={() => {
            stopSearch()
            setOpen(false)
          }}
        >
          {t('migration.cancel')}
        </Button>
      </form>

      {fallbackQuery && fallbackQuery.toLocaleLowerCase() !== query.trim().toLocaleLowerCase() ? (
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-txt3">
          <span>{t('migration.altHint')}</span>
          <button
            type="button"
            disabled={copying}
            onClick={() => void search(fallbackQuery)}
            className="rounded-full bg-bg/60 px-2.5 py-0.5 text-txt2 ring-1 ring-inset ring-line transition hover:bg-raised2 hover:text-accent"
          >
            {t('migration.tryQuery', { query: fallbackQuery })}
          </button>
        </div>
      ) : null}

      {searching ? (
        <p className="tnum text-txt3">
          {progress.total > 0
            ? t('migration.progress', { done: progress.done, total: progress.total })
            : t('migration.searching')}
        </p>
      ) : null}

      {failed > 0 ? <p className="text-warn">{t('migration.failedSources', { n: failed })}</p> : null}
      {searched && !searching && candidates.length === 0 ? (
        <p className="text-txt3">{t('migration.noCandidates')}</p>
      ) : null}

      {candidates.length > 0 ? (
        <ul className="max-h-64 space-y-1.5 overflow-y-auto">
          {candidates.map((c) => (
            <li key={`${c.sourceId}:${c.id}`}>
              <button
                type="button"
                onClick={() => void select(c)}
                disabled={busy}
                className={`flex w-full items-center justify-between gap-2 rounded-card px-3 py-2 text-start ring-1 ring-inset transition hover:ring-accent ${
                  selected?.id === c.id ? 'ring-accent' : 'ring-line'
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-txt" dir="auto">
                    {c.title}
                  </span>
                  <span className="text-txt3">{c.sourceName}</span>
                </span>
                {c.tier === 'exact' ? <Chip tone="accent">{t('migration.exact')}</Chip> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {loadingTarget ? <p className="text-txt3">{t('migration.loading')}</p> : null}

      {target ? (
        <div className="space-y-2 border-t border-line pt-3">
          <p className="tnum text-txt2">
            {tp('manga.chapters', target.chapters.nodes.length)} ·{' '}
            {t('migration.matchCount', { matches: pairs.length, total: progressed })}
          </p>
          <Button tone="primary" small disabled={copying} onClick={() => void copy()}>
            {copying ? t('migration.copying') : t('migration.copy')}
          </Button>
          <p className="leading-relaxed text-txt3">{t('migration.safe')}</p>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}
