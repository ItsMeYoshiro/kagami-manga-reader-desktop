import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { useSources } from '@/lib/queries'
import { limitSearch } from '@/lib/concurrency'
import { SEARCH_SOURCE_MUTATION } from '@/lib/gql/operations/sources'
import { FETCH_MANGA_AND_CHAPTERS_MUTATION, MANGA_DETAIL_QUERY } from '@/lib/gql/operations/manga'
import { SET_IN_LIBRARY_MUTATION } from '@/lib/gql/operations/library'
import { SAVE_PROGRESS_MUTATION } from '@/lib/gql/operations/reader'
import { COPY_READ_CHAPTERS_MUTATION } from '@/lib/gql/operations/migration'
import { UPDATE_MANGA_CATEGORIES_MUTATION } from '@/lib/gql/operations/categories'
import type { MangaDetailQuery, SearchSourceMutation } from '@/lib/gql/generated/graphql'
import { matchChapterProgress, normalizeMangaTitle } from '@/lib/sources/unified'
import { Button } from '@/components/ui'
import { useT } from '@/lib/i18n'
import { errorMessage } from '@/lib/format'

type Manga = NonNullable<MangaDetailQuery['manga']>
type Candidate = { id: number; title: string; sourceName: string; sourceId: string }

/** How many sources one search asks. Each is a trip to someone's website. */
const MAX_SOURCES = 25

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
  const t = useT()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: sources } = useSources()
  const [open, setOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [failed, setFailed] = useState(0)
  const [selected, setSelected] = useState<Candidate | null>(null)
  const [target, setTarget] = useState<Manga | null>(null)
  const [loadingTarget, setLoadingTarget] = useState(false)
  const [copying, setCopying] = useState(false)
  const [error, setError] = useState('')

  const search = async (): Promise<void> => {
    setSearching(true)
    setError('')
    setSelected(null)
    setTarget(null)
    try {
      const nodes = sources?.sources.nodes ?? []
      const current = nodes.find((s) => s.id === manga.source?.id)
      // Same language as the current source: another language's edition is a
      // different translation, with different chapter splits.
      const others = nodes
        .filter((s) => s.id !== manga.source?.id && s.id !== '0' && (!current || s.lang === current.lang))
        .slice(0, MAX_SOURCES)
      const responses = await Promise.allSettled(
        others.map((source) =>
          limitSearch(async () => {
            const result = await request<SearchSourceMutation>(SEARCH_SOURCE_MUTATION, {
              source: source.id,
              query: manga.title,
              page: 1,
            })
            return (result.fetchSourceManga?.mangas ?? []).slice(0, 8).map((hit) => ({
              id: hit.id,
              title: hit.title,
              sourceId: source.id,
              sourceName: source.displayName,
            }))
          }),
        ),
      )
      const key = normalizeMangaTitle(manga.title)
      const relevant = responses
        .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
        .filter((hit) => {
          const other = normalizeMangaTitle(hit.title)
          return !!key && !!other && (other.includes(key) || key.includes(other))
        })
      // Exact title matches first.
      relevant.sort(
        (a, b) =>
          Number(normalizeMangaTitle(b.title) === key) - Number(normalizeMangaTitle(a.title) === key),
      )
      setCandidates(relevant)
      setFailed(responses.filter((r) => r.status === 'rejected').length)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSearching(false)
      setSearched(true)
    }
  }

  const select = async (candidate: Candidate): Promise<void> => {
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

  const busy = searching || loadingTarget || copying

  return (
    <div className="mt-4 max-w-xl space-y-3 rounded-card bg-raised p-4 text-xs">
      <p className="leading-relaxed text-txt2">{t('migration.hint')}</p>
      <div className="flex gap-2">
        <Button small tone="neutral" disabled={busy} onClick={() => void search()}>
          {searching ? t('migration.searching') : t('migration.find')}
        </Button>
        <Button small tone="ghost" disabled={copying} onClick={() => setOpen(false)}>
          {t('migration.cancel')}
        </Button>
      </div>

      {failed > 0 ? <p className="text-warn">{t('migration.failedSources', { n: failed })}</p> : null}
      {searched && !searching && candidates.length === 0 ? (
        <p className="text-txt3">{t('migration.noCandidates')}</p>
      ) : null}

      {candidates.length > 0 ? (
        <ul className="max-h-64 space-y-1.5 overflow-y-auto">
          {candidates.map((c) => (
            <li key={`${c.sourceId}:${c.id}`}>
              <button
                onClick={() => void select(c)}
                disabled={busy}
                className={`block w-full rounded-card px-3 py-2 text-start ring-1 ring-inset transition hover:ring-accent ${
                  selected?.id === c.id ? 'ring-accent' : 'ring-line'
                }`}
              >
                <span className="block text-txt" dir="auto">{c.title}</span>
                <span className="text-txt3">{c.sourceName}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {loadingTarget ? <p className="text-txt3">{t('migration.loading')}</p> : null}

      {target ? (
        <div className="space-y-2 border-t border-line pt-3">
          <p className="text-txt2">{t('migration.matchCount', { matches: pairs.length, total: progressed })}</p>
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
