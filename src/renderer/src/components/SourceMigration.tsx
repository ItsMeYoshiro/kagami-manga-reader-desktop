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
import { CHANGE_MANGA_CATEGORY_MUTATION } from '@/lib/gql/operations/categories'
import { COPY_READ_CHAPTERS_MUTATION } from '@/lib/gql/operations/migration'
import type { MangaDetailQuery, SearchSourceMutation } from '@/lib/gql/generated/graphql'
import { matchChapterProgress, normalizeMangaTitle } from '@/lib/sources/unified'
import { useT } from '@/lib/i18n'
import { errorMessage } from '@/lib/format'

type Manga = NonNullable<MangaDetailQuery['manga']>
type Candidate = { id: number; title: string; sourceName: string; sourceId: string }

/**
 * Deliberately a *copy* wizard: the source manga is never removed and chapter
 * progress is never guessed by list index. The user chooses and confirms.
 */
export function SourceMigration({ manga }: { manga: Manga }): React.ReactNode {
  const t = useT()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: sources } = useSources()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [failed, setFailed] = useState(0)
  const [target, setTarget] = useState<Manga | null>(null)
  const [selected, setSelected] = useState<Candidate | null>(null)
  const [copying, setCopying] = useState(false)
  const [error, setError] = useState('')

  const search = async (): Promise<void> => {
    setLoading(true)
    setError('')
    setTarget(null)
    setSelected(null)
    try {
      const current = sources?.sources.nodes.find((s) => s.id === manga.source?.id)
      const others = (sources?.sources.nodes ?? []).filter((s) =>
        s.id !== manga.source?.id && s.id !== '0' && (!current || s.lang === current.lang),
      ).slice(0, 25)
      const responses = await Promise.allSettled(others.map((source) => limitSearch(async () => {
        const result = await request<SearchSourceMutation>(SEARCH_SOURCE_MUTATION, {
          source: source.id, query: manga.title, page: 1,
        })
        return (result.fetchSourceManga?.mangas ?? []).slice(0, 8).map((hit) => ({
          id: hit.id, title: hit.title, sourceId: source.id, sourceName: source.displayName,
        }))
      })))
      const key = normalizeMangaTitle(manga.title)
      const hits = responses.flatMap((response) => response.status === 'fulfilled' ? response.value : [])
      const relevant = hits.filter((hit) => {
        const other = normalizeMangaTitle(hit.title)
        return !!key && !!other && (other.includes(key) || key.includes(other))
      })
      setCandidates(relevant.sort((a, b) => Number(normalizeMangaTitle(b.title) === key) - Number(normalizeMangaTitle(a.title) === key)))
      setFailed(responses.filter((response) => response.status === 'rejected').length)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setLoading(false)
    }
  }

  const select = async (candidate: Candidate): Promise<void> => {
    setSelected(candidate)
    setTarget(null)
    setLoading(true)
    setError('')
    try {
      let detail = await request<MangaDetailQuery>(MANGA_DETAIL_QUERY, { id: candidate.id })
      if (!detail.manga?.initialized || !detail.manga.chapters.nodes.length) {
        await request(FETCH_MANGA_AND_CHAPTERS_MUTATION, { id: candidate.id })
        detail = await request<MangaDetailQuery>(MANGA_DETAIL_QUERY, { id: candidate.id })
      }
      if (!detail.manga) throw new Error(t('migration.missing'))
      setTarget(detail.manga)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setLoading(false)
    }
  }

  const pairs = target ? matchChapterProgress(manga.chapters.nodes, target.chapters.nodes) : []
  const categories = manga.categories.nodes.map(c => c.id).filter(id => id !== 0)
  const progressed = manga.chapters.nodes.filter(c => c.isRead || c.lastPageRead > 0).length
  const readPairs = pairs.filter(({ from, to }) => from.isRead && !to.isRead)
  const partialPairs = pairs.filter(({ from, to }) => !from.isRead && !to.isRead && from.lastPageRead > 0)
  const copyProgress = async (): Promise<void> => {
    if (!target || !selected || copying) return
    setCopying(true)
    setError('')
    try {
      // A failed request leaves the original intact. Retries are idempotent.
      await request(SET_IN_LIBRARY_MUTATION, { id: target.id, inLibrary: true })
      if (categories.length) await request(CHANGE_MANGA_CATEGORY_MUTATION, { id: target.id, add: categories, remove: [] })
      if (readPairs.length) {
        await request(COPY_READ_CHAPTERS_MUTATION, { ids: readPairs.map(({ to }) => to.id) })
      }
      for (const { from, to } of partialPairs) {
        const copied = (to.pageCount ?? 0) > 0 ? Math.min(from.lastPageRead, (to.pageCount ?? 1) - 1) : from.lastPageRead
        const page = Math.max(to.lastPageRead, copied)
        await request(SAVE_PROGRESS_MUTATION, { id: to.id, lastPageRead: Math.max(0, page), isRead: null })
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['library'] }),
        qc.invalidateQueries({ queryKey: ['categories'] }),
        qc.invalidateQueries({ queryKey: ['manga', target.id] }),
      ])
      navigate(`/manga/${target.id}`)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setCopying(false)
    }
  }

  return (
    <div className="mt-3 max-w-xl">
      <button type="button" onClick={() => setOpen((value) => !value)} className="rounded-lg border border-line px-3 py-2 text-xs text-txt2 hover:text-accent">
        {t('migration.open')}
      </button>
      {open ? (
        <div className="mt-3 rounded-lg border border-line bg-raised p-4 text-xs">
          <p className="mb-2 leading-relaxed text-txt2">{t('migration.hint')}</p>
          <button disabled={loading || copying} onClick={() => void search()} className="rounded-lg bg-accent px-3 py-2 font-medium text-accent-ink disabled:opacity-50">
            {loading ? t('migration.searching') : t('migration.find')}
          </button>
          {failed > 0 ? <p className="mt-2 text-warn">{t('migration.failedSources', { n: failed })}</p> : null}
          <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
            {candidates.map((candidate) => (
              <button key={`${candidate.sourceId}:${candidate.id}`} onClick={() => void select(candidate)} disabled={loading || copying} className={`block w-full rounded-lg border p-2 text-start hover:border-accent ${selected?.id === candidate.id ? 'border-accent' : 'border-line'}`}>
                <span className="block text-txt">{candidate.title}</span>
                <span className="text-txt3">{candidate.sourceName}</span>
              </button>
            ))}
          </div>
          {!loading && !candidates.length ? <p className="mt-2 text-txt3">{t('migration.noCandidates')}</p> : null}
          {target ? (
            <div className="mt-3 border-t border-line pt-3">
              <p className="mb-2 text-txt2">{t('migration.matchCount', { matches: pairs.length, total: progressed })}</p>
              <button disabled={copying} onClick={() => void copyProgress()} className="rounded-lg bg-accent px-3 py-2 font-semibold text-accent-ink disabled:opacity-50">
                {copying ? t('migration.copying') : t('migration.copy')}
              </button>
              <p className="mt-2 text-txt3">{t('migration.safe')}</p>
            </div>
          ) : null}
          {error ? <p role="alert" className="mt-2 text-danger">{error}</p> : null}
        </div>
      ) : null}
    </div>
  )
}
