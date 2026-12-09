import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { assetUrl, request } from '@/lib/gql/client'
import { isNoChaptersError } from '@/lib/errors'
import { errorMessage, statusLabel } from '@/lib/format'
import { countAddedChapters, epochSecondsToMillis, isAbortError } from '@/lib/chapters/update'
import { ChapterList, type ChapterUpdateOutcome } from '@/components/ChapterList'
import { MangaCategories } from '@/components/MangaCategories'
import { MangaTracking } from '@/components/MangaTracking'
import { SourceMigration } from '@/components/SourceMigration'
import { Button, Chip, ErrorNote, IconButton } from '@/components/ui'
import { BackIcon, BookmarkIcon, LibraryIcon } from '@/components/ui/Icons'
import { useLanguage } from '@/lib/i18n'
import { chapterToResume } from '@/lib/reader/resumeChapter'
import { estimateNextChapter } from '@/lib/chapters/eta'
import {
  MANGA_DETAIL_QUERY,
  FETCH_MANGA_AND_CHAPTERS_MUTATION,
} from '@/lib/gql/operations/manga'
import { SET_IN_LIBRARY_MUTATION } from '@/lib/gql/operations/library'
import type {
  FetchMangaAndChaptersMutation,
  MangaDetailQuery,
  SetInLibraryMutation,
} from '@/lib/gql/generated/graphql'

export function MangaDetail(): React.ReactNode {
  const { id } = useParams<{ id: string }>()
  const mangaId = Number(id)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { t, tp } = useLanguage()
  const [expanded, setExpanded] = useState(false)
  const [coverOpen, setCoverOpen] = useState(false)
  const [coverFailed, setCoverFailed] = useState(false)
  const coverDialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    setCoverOpen(false)
    setCoverFailed(false)
  }, [mangaId])

  useEffect(() => {
    const d = coverDialog.current
    if (!d) return
    if (coverOpen && !d.open) d.showModal()
    if (!coverOpen && d.open) d.close()
  }, [coverOpen])

  const detail = useQuery({
    queryKey: ['manga', mangaId],
    queryFn: () => request<MangaDetailQuery>(MANGA_DETAIL_QUERY, { id: mangaId }),
    enabled: Number.isFinite(mangaId),
  })

  const manga = detail.data?.manga

  // A source search only stores the minimum (id, title, cover). Details and
  // chapters exist only after pulling from the remote source — which we do
  // automatically once on first visit, and again whenever the user clicks
  // Update. Both share one AbortController so Stop or navigating away aborts
  // the in-flight request cleanly.
  const [fetching, setFetching] = useState(false)
  const [fetchError, setFetchError] = useState<unknown>(null)
  const [updateOutcome, setUpdateOutcome] = useState<ChapterUpdateOutcome>(null)
  const abortRef = useRef<AbortController | null>(null)
  const runSeq = useRef(0)
  const hydrateAttempted = useRef(false)

  const runFetch = useCallback(
    async (mode: 'hydrate' | 'manual', previousIds?: ReadonlySet<number>): Promise<void> => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      const seq = ++runSeq.current
      setFetching(true)
      setFetchError(null)
      setUpdateOutcome(null)

      let aborted = false
      try {
        const res = await request<FetchMangaAndChaptersMutation>(
          FETCH_MANGA_AND_CHAPTERS_MUTATION,
          { id: mangaId },
          controller.signal,
        )
        if (runSeq.current !== seq) return
        if (mode === 'manual' && previousIds) {
          const added = countAddedChapters(previousIds, res.fetchMangaAndChapters?.chapters ?? [])
          setUpdateOutcome(added > 0 ? { kind: 'added', count: added } : { kind: 'upToDate' })
        }
      } catch (err) {
        if (runSeq.current !== seq || isAbortError(err)) {
          aborted = true
          return
        }
        setFetchError(err)
      } finally {
        if (abortRef.current === controller) abortRef.current = null
        if (runSeq.current === seq) setFetching(false)
        if (!aborted) {
          // Refresh even on a partial GraphQL error: Suwayomi often initializes
          // title metadata before the extension reports "No chapters found".
          void qc.invalidateQueries({ queryKey: ['manga', mangaId] })
          void qc.invalidateQueries({ queryKey: ['library'] })
        }
      }
    },
    [mangaId, qc],
  )

  const stopUpdate = useCallback((): void => {
    runSeq.current += 1
    abortRef.current?.abort()
    abortRef.current = null
    setFetching(false)
    setFetchError(null)
    setUpdateOutcome({ kind: 'stopped' })
  }, [])

  // Guard against re-firing and abort any in-flight update when switching
  // titles or leaving the screen.
  useEffect(() => {
    hydrateAttempted.current = false
    runSeq.current += 1
    abortRef.current?.abort()
    abortRef.current = null
    setFetching(false)
    setFetchError(null)
    setUpdateOutcome(null)
    return () => {
      runSeq.current += 1
      abortRef.current?.abort()
      abortRef.current = null
    }
  }, [mangaId])

  useEffect(() => {
    if (!manga || hydrateAttempted.current) return
    if (!manga.initialized || manga.chapters.nodes.length === 0) {
      hydrateAttempted.current = true
      void runFetch('hydrate')
    }
  }, [manga, runFetch])

  const toggleLibrary = useMutation({
    mutationFn: (inLibrary: boolean) =>
      request<SetInLibraryMutation>(SET_IN_LIBRARY_MUTATION, { id: mangaId, inLibrary }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['manga', mangaId] })
      void qc.invalidateQueries({ queryKey: ['library'] })
    },
  })

  if (detail.isLoading) {
    return <p className="p-8 text-[13px] text-txt3">{t('manga.loading')}</p>
  }
  if (detail.error) {
    return <ErrorNote>{errorMessage(detail.error)}</ErrorNote>
  }
  if (!manga) {
    return <p className="p-8 text-[13px] text-txt3">{t('manga.notFound')}</p>
  }

  const chapters = manga.chapters.nodes
  // Sources repeat genres -- some list the same tag once per language entry.
  // Left alone that is both a duplicated chip and a duplicated React key.
  const genres = [...new Set(manga.genre)]
  const read = chapters.filter((c) => c.isRead).length
  const cover = manga.thumbnailUrl && !coverFailed ? assetUrl(manga.thumbnailUrl) : null

  // Where the user stopped, which is not always the first unread chapter: a
  // chapter left halfway wins over older ones that were skipped.
  const resume = chapterToResume(chapters)
  const started = read > 0 || (resume !== undefined && resume.lastPageRead > 0)
  const nextEta = estimateNextChapter(chapters, manga.status)

  const noChapters = fetchError !== null && isNoChaptersError(fetchError)
  const hydrateError = fetchError !== null && !noChapters ? errorMessage(fetchError) : null
  const lastFetchedAt = epochSecondsToMillis(manga.chaptersLastFetchedAt)
  const triggerManualUpdate = (): void => {
    void runFetch(
      'manual',
      new Set(chapters.map((c) => c.id)),
    )
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="relative">
        {/* The cover itself, blurred, as the header's backdrop: the title takes
            on the colour of its own artwork instead of everyone else's grey. */}
        {cover ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[360px] overflow-hidden">
            <img
              src={cover}
              alt=""
              aria-hidden="true"
              className="h-full w-full scale-125 object-cover opacity-40 blur-3xl saturate-150"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-bg/40 via-bg/75 to-bg" />
          </div>
        ) : null}

        {/* The artwork spans the window, the content does not: on a wide screen
            the description would be a 1200px line and each chapter's buttons
            would sit half a metre from its title. */}
        <div className="relative mx-auto max-w-[1120px] px-6 pt-4">
          <div className="flex items-center gap-2">
            <IconButton
              label={t('manga.back')}
              onClick={() => {
                const idx = (window.history.state as { idx?: number } | null)?.idx
                if (typeof idx === 'number' && idx > 0) navigate(-1)
                else navigate('/library', { replace: true })
              }}
            >
              <BackIcon />
            </IconButton>
            <span className="truncate text-xs text-txt3">{manga.source?.displayName}</span>
          </div>

          <div className="mt-4 flex flex-col gap-6 pb-6 md:flex-row">
            <div className="w-40 shrink-0">
              {cover ? (
                <button
                  type="button"
                  onClick={() => setCoverOpen(true)}
                  aria-label={t('manga.openCover')}
                  className="block aspect-2/3 w-full cursor-zoom-in overflow-hidden rounded-panel bg-raised shadow-2xl shadow-black/60 ring-1 ring-white/10 transition hover:ring-accent/50"
                >
                  <img
                    src={cover}
                    alt=""
                    onError={() => setCoverFailed(true)}
                    className="h-full w-full object-cover"
                  />
                </button>
              ) : (
                <div className="grid aspect-2/3 place-items-center overflow-hidden rounded-panel bg-gradient-to-b from-raised2/60 to-raised text-txt3/40 shadow-2xl shadow-black/60 ring-1 ring-white/10">
                  <LibraryIcon className="h-10 w-10" />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h1 className="font-display text-[26px] leading-tight font-medium text-txt">
                {manga.title}
              </h1>

              <p className="mt-1.5 text-[13px] text-txt2">
                {[manga.author, manga.artist !== manga.author ? manga.artist : null]
                  .filter(Boolean)
                  .join(' · ') || t('manga.unknownAuthor')}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Chip>{statusLabel(manga.status)}</Chip>
                {chapters.length > 0 ? (
                  <Chip>
                    <span className="tnum">
                      {read}/{chapters.length}
                    </span>{' '}
                    {t('manga.read')}
                  </Chip>
                ) : null}
                {manga.unreadCount > 0 ? (
                  <Chip tone="accent">{tp('library.unread', manga.unreadCount)}</Chip>
                ) : null}
                {manga.downloadCount > 0 ? (
                  <Chip>{t('manga.downloaded', { n: manga.downloadCount })}</Chip>
                ) : null}
                {nextEta ? (
                  <Chip>
                    <span className="tnum">
                      {nextEta.daysUntil <= 0
                        ? t('manga.nextChapter.soon')
                        : nextEta.daysUntil === 1
                          ? t('manga.nextChapter.tomorrow')
                          : tp('manga.nextChapter.inDays', nextEta.daysUntil)}
                    </span>
                  </Chip>
                ) : null}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {resume ? (
                  <Button
                    tone="primary"
                    onClick={() =>
                      navigate(`/manga/${mangaId}/chapter/${resume.id}`, {
                        state: { fromManga: true },
                      })
                    }
                  >
                    {started ? t('manga.continue') : t('manga.start')}
                  </Button>
                ) : null}
                <Button
                  tone={manga.inLibrary ? 'danger' : 'neutral'}
                  onClick={() => toggleLibrary.mutate(!manga.inLibrary)}
                  disabled={toggleLibrary.isPending}
                >
                  <BookmarkIcon />
                  {manga.inLibrary ? t('manga.inLibrary') : t('manga.addToLibrary')}
                </Button>
              </div>

              {/* Shelves are part of the library: a title outside it has none. */}
              {manga.inLibrary ? (
                <>
                  <MangaCategories
                    mangaId={mangaId}
                    assigned={manga.categories.nodes.map((c) => c.id)}
                  />
                  <MangaTracking mangaId={mangaId} mangaTitle={manga.title} />
                  <SourceMigration manga={manga} />
                </>
              ) : null}

              {manga.description ? (
                <div className="mt-5">
                  <p
                    className={`text-[13px] leading-relaxed whitespace-pre-line text-txt2 ${
                      expanded ? '' : 'line-clamp-4'
                    }`}
                  >
                    {manga.description}
                  </p>
                  <button
                    onClick={() => setExpanded((v) => !v)}
                    className="mt-1.5 text-xs font-medium text-accent hover:underline"
                  >
                    {expanded ? t('manga.less') : t('manga.more')}
                  </button>
                </div>
              ) : null}

              {genres.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {genres.map((g) => (
                    <span
                      key={g}
                      className="rounded-full px-2.5 py-1 text-[11px] text-txt2 ring-1 ring-inset ring-line"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Positioned so it paints above the backdrop, which is 360px tall and
          runs past a short header (a title with no description or genres). */}
      <div className="relative mx-auto max-w-[1120px]">
        <ChapterList
          mangaId={mangaId}
          chapters={chapters}
          fetching={fetching}
          error={hydrateError}
          noChapters={noChapters}
          canUpdate={manga.source !== null}
          lastFetchedAt={lastFetchedAt}
          updateOutcome={updateOutcome}
          onUpdate={triggerManualUpdate}
          onStopUpdate={stopUpdate}
          onRetry={triggerManualUpdate}
        />
      </div>

      {cover ? (
        <dialog
          ref={coverDialog}
          aria-label={manga.title}
          onClose={() => setCoverOpen(false)}
          onClick={(e) => {
            if (e.target === e.currentTarget) setCoverOpen(false)
          }}
          className="m-auto max-h-[92vh] max-w-[92vw] overflow-visible bg-transparent p-0 backdrop:bg-black/80"
        >
          <img
            src={cover}
            alt={manga.title}
            className="max-h-[90vh] max-w-[90vw] rounded-panel object-contain shadow-2xl shadow-black/80 ring-1 ring-white/10"
          />
        </dialog>
      ) : null}
    </div>
  )
}
