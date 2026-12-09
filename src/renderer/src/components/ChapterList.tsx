import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { chapterLabel, errorMessage, formatDate, formatDateTime } from '@/lib/format'
import { useDownloads } from '@/lib/downloads/DownloadsProvider'
import {
  chaptersPreviousToToggleRead,
  partitionSelection,
  toggleSelectionRange,
} from '@/lib/downloads/batch'
import { cancelDownloads, retryDownloads } from '@/lib/downloads/actions'
import {
  DEFAULT_CHAPTER_FILTERS,
  activeChapterFilterCount,
  cycleTriFilter,
  queryChapters,
  scopedChapterDownloadTargets,
  type ChapterFilterKey,
  type ChapterFilterState,
} from '@/lib/chapters/controls'
import { useChapterView } from '@/lib/chapters/viewStore'
import { ChapterViewMenu } from '@/components/ChapterViewMenu'
import { Button, ErrorNote, IconButton } from '@/components/ui'
import {
  BookmarkIcon,
  CheckDownIcon,
  CheckIcon,
  CloseIcon,
  DownloadIcon,
  RefreshIcon,
  TrashIcon,
} from '@/components/ui/Icons'
import { useLanguage } from '@/lib/i18n'
import { syncTrackProgress } from '@/lib/trackers/sync'
import {
  UPDATE_CHAPTER_MUTATION,
  UPDATE_CHAPTERS_READ_MUTATION,
} from '@/lib/gql/operations/manga'
import {
  DELETE_DOWNLOADS_MUTATION,
  ENQUEUE_DOWNLOADS_MUTATION,
} from '@/lib/gql/operations/downloads'
import type {
  MangaDetailQuery,
  UpdateChapterMutation,
  UpdateChaptersReadMutation,
} from '@/lib/gql/generated/graphql'

type Chapter = NonNullable<MangaDetailQuery['manga']>['chapters']['nodes'][number]

export type ChapterUpdateOutcome =
  | null
  | { kind: 'upToDate' }
  | { kind: 'added'; count: number }

export function ChapterList({
  mangaId,
  chapters,
  fetching = false,
  error = null,
  noChapters = false,
  canUpdate = true,
  lastFetchedAt = null,
  updateOutcome = null,
  onUpdate,
  onRetry,
}: {
  mangaId: number
  chapters: Chapter[]
  fetching?: boolean
  error?: string | null
  noChapters?: boolean
  canUpdate?: boolean
  lastFetchedAt?: string | null
  updateOutcome?: ChapterUpdateOutcome
  onUpdate?: () => void
  onRetry?: () => void
}): React.ReactNode {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { t, tp, language } = useLanguage()
  const { byChapter, refresh } = useDownloads()
  const { sort, display } = useChapterView()
  const [filters, setFilters] = useState<ChapterFilterState>(DEFAULT_CHAPTER_FILTERS)

  const [menuOpen, setMenuOpen] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<number>>(() => new Set())
  const [pendingIds, setPendingIds] = useState<Set<number>>(() => new Set())
  const [confirmDeleteIds, setConfirmDeleteIds] = useState<number[] | null>(null)
  const confirmDialog = useRef<HTMLDialogElement>(null)
  const anchorId = useRef<number | null>(null)

  const markPending = (ids: number[], active: boolean): void => {
    setPendingIds((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        if (active) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }

  const enterSelect = (id: number): void => {
    setMenuOpen(false)
    setSelecting(true)
    setSelected(new Set([id]))
    anchorId.current = id
  }

  const exitSelect = (): void => {
    setSelecting(false)
    setSelected(new Set())
    anchorId.current = null
  }

  const toggleFilter = (key: ChapterFilterKey): void => {
    setFilters((prev) => ({ ...prev, [key]: cycleTriFilter(prev[key]) }))
  }
  const resetFilters = (): void => setFilters(DEFAULT_CHAPTER_FILTERS)

  // Navigating to a different title must not carry selection or filter state across.
  useEffect(() => {
    setMenuOpen(false)
    setFilters(DEFAULT_CHAPTER_FILTERS)
    setSelecting(false)
    setSelected(new Set())
    setPendingIds(new Set())
    setConfirmDeleteIds(null)
    anchorId.current = null
  }, [mangaId])

  useEffect(() => {
    const d = confirmDialog.current
    if (!d) return
    if (confirmDeleteIds && !d.open) d.showModal()
    if (!confirmDeleteIds && d.open) d.close()
  }, [confirmDeleteIds])

  useEffect(() => {
    if (!selecting) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') exitSelect()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selecting])

  const invalidate = (): void => {
    void qc.invalidateQueries({ queryKey: ['manga', mangaId] })
    void qc.invalidateQueries({ queryKey: ['library'] })
    void qc.invalidateQueries({ queryKey: ['bookmarks'] })
  }

  const toggleRead = useMutation({
    mutationFn: (vars: { id: number; isRead: boolean }) =>
      request<UpdateChapterMutation>(UPDATE_CHAPTER_MUTATION, vars),
    onSuccess: (_data, vars) => {
      invalidate()
      if (vars.isRead) syncTrackProgress(mangaId, qc)
    },
  })
  const bulkSetRead = useMutation({
    mutationFn: (vars: { ids: number[]; isRead: boolean }) =>
      request<UpdateChaptersReadMutation>(UPDATE_CHAPTERS_READ_MUTATION, vars),
    onMutate: (vars) => markPending(vars.ids, true),
    onSuccess: (_data, vars) => {
      invalidate()
      if (vars.isRead) syncTrackProgress(mangaId, qc)
    },
    onSettled: (_data, _err, vars) => markPending(vars.ids, false),
  })
  const toggleBookmark = useMutation({
    mutationFn: (vars: { id: number; isBookmarked: boolean }) =>
      request<UpdateChapterMutation>(UPDATE_CHAPTER_MUTATION, vars),
    onMutate: (vars) => markPending([vars.id], true),
    onSuccess: invalidate,
    onSettled: (_data, _err, vars) => markPending([vars.id], false),
  })

  // The queue itself arrives over the subscription; these mutations only push
  // it and reconcile against the server snapshot so a dropped event never
  // leaves a chapter stuck in the wrong state.
  const download = useMutation({
    mutationFn: async (ids: number[]) => {
      await request(ENQUEUE_DOWNLOADS_MUTATION, { ids })
      await refresh()
    },
    onMutate: (ids) => markPending(ids, true),
    onSettled: (_data, _err, ids) => markPending(ids, false),
  })
  const cancel = useMutation({
    mutationFn: (ids: number[]) => cancelDownloads(ids, refresh),
    onMutate: (ids) => markPending(ids, true),
    onSettled: (_data, _err, ids) => markPending(ids, false),
  })
  const retry = useMutation({
    mutationFn: (ids: number[]) => retryDownloads(ids, refresh),
    onMutate: (ids) => markPending(ids, true),
    onSettled: (_data, _err, ids) => markPending(ids, false),
  })
  const deleteDownload = useMutation({
    mutationFn: (ids: number[]) => request(DELETE_DOWNLOADS_MUTATION, { ids }),
    onMutate: (ids) => markPending(ids, true),
    onSuccess: invalidate,
    onSettled: (_data, _err, ids) => markPending(ids, false),
  })

  const visibleChapters = useMemo(
    () => queryChapters(chapters, { filters, sort, locale: language }),
    [chapters, filters, sort, language],
  )
  const visibleIds = useMemo(() => visibleChapters.map((c) => c.id), [visibleChapters])
  const queuedIds = useMemo(() => new Set(byChapter.keys()), [byChapter])

  const targets = useMemo(
    () => scopedChapterDownloadTargets(visibleChapters, queuedIds),
    [visibleChapters, queuedIds],
  )
  const {
    downloadUnread: unreadToDownload,
    downloadAll: allToDownload,
    cancelQueued: queuedInList,
    deleteDownloaded: downloadedInList,
  } = targets
  const filtered = activeChapterFilterCount(filters) > 0
  const selection = useMemo(
    () => partitionSelection(visibleChapters, selected, queuedIds),
    [visibleChapters, selected, queuedIds],
  )
  const previousToggle = useMemo(
    () => (selecting ? chaptersPreviousToToggleRead(visibleChapters, selected) : null),
    [selecting, visibleChapters, selected],
  )

  const toggleSelected = (id: number, shiftKey: boolean): void => {
    // Capture the previous anchor synchronously before queueing the state
    // updater: React runs the updater asynchronously, so mutating `anchorId`
    // before reading it collapsed every Shift-click into a single-row toggle.
    const previousAnchor = anchorId.current
    anchorId.current = id
    setSelected((prev) => toggleSelectionRange(visibleIds, prev, previousAnchor, id, shiftKey))
  }

  const bulkBusy =
    download.isPending ||
    cancel.isPending ||
    retry.isPending ||
    deleteDownload.isPending ||
    bulkSetRead.isPending
  const actionError =
    download.error ?? cancel.error ?? retry.error ?? deleteDownload.error ?? bulkSetRead.error

  return (
    <>
      {selecting ? (
        <div className="sticky top-0 z-20 flex flex-wrap items-center gap-2 border-b border-line/60 bg-bg/95 px-6 py-3 backdrop-blur-xs">
          <span className="tnum text-[13px] font-medium text-txt">
            {tp('chapters.bulk.selected', selected.size)}
          </span>
          <button
            onClick={() => {
              setSelected(new Set(unreadToDownload))
              anchorId.current = null
            }}
            disabled={unreadToDownload.length === 0}
            className="rounded-full px-2.5 py-1 text-xs text-txt2 transition hover:bg-raised2 hover:text-txt disabled:pointer-events-none disabled:opacity-40"
          >
            {t('chapters.bulk.selectUnread')}
          </button>
          <button
            onClick={() => {
              setSelected(new Set(visibleIds))
              anchorId.current = null
            }}
            disabled={visibleIds.length === 0}
            className="rounded-full px-2.5 py-1 text-xs text-txt2 transition hover:bg-raised2 hover:text-txt disabled:pointer-events-none disabled:opacity-40"
          >
            {t('chapters.bulk.selectAll')}
          </button>
          {selected.size > 0 ? (
            <button
              onClick={() => {
                setSelected(new Set())
                anchorId.current = null
              }}
              className="rounded-full px-2.5 py-1 text-xs text-txt3 transition hover:bg-raised2 hover:text-txt"
            >
              {t('chapters.bulk.clearSelection')}
            </button>
          ) : null}

          <div className="flex-1" />

          {selection.toMarkRead.length > 0 ? (
            <Button
              tone="neutral"
              small
              disabled={bulkBusy}
              onClick={() =>
                bulkSetRead.mutate(
                  { ids: selection.toMarkRead, isRead: true },
                  { onSuccess: exitSelect },
                )
              }
            >
              <CheckIcon className="h-4 w-4" />
              <span className="tnum">
                {t('chapters.bulk.markRead', { n: selection.toMarkRead.length })}
              </span>
            </Button>
          ) : null}

          {selection.toMarkUnread.length > 0 ? (
            <Button
              tone="neutral"
              small
              disabled={bulkBusy}
              onClick={() =>
                bulkSetRead.mutate(
                  { ids: selection.toMarkUnread, isRead: false },
                  { onSuccess: exitSelect },
                )
              }
            >
              <span className="tnum">
                {t('chapters.bulk.markUnread', { n: selection.toMarkUnread.length })}
              </span>
            </Button>
          ) : null}

          {previousToggle ? (
            <Button
              tone="neutral"
              small
              disabled={bulkBusy}
              onClick={() => bulkSetRead.mutate(previousToggle, { onSuccess: exitSelect })}
            >
              <CheckDownIcon className="h-4 w-4" />
              <span className="tnum">
                {previousToggle.isRead
                  ? t('chapters.bulk.markPreviousRead', { n: previousToggle.ids.length })
                  : t('chapters.bulk.markPreviousUnread', { n: previousToggle.ids.length })}
              </span>
            </Button>
          ) : null}

          <Button
            tone="primary"
            small
            disabled={selection.toDownload.length === 0 || bulkBusy}
            onClick={() =>
              download.mutate(selection.toDownload, {
                onSuccess: exitSelect,
              })
            }
          >
            <DownloadIcon className="h-4 w-4" />
            {selection.toDownload.length > 0
              ? t('chapters.bulk.downloadSelected', { n: selection.toDownload.length })
              : t('chapters.bulk.button')}
          </Button>

          {selection.toCancel.length > 0 ? (
            <Button
              tone="danger"
              small
              disabled={bulkBusy}
              onClick={() =>
                cancel.mutate(selection.toCancel, {
                  onSuccess: exitSelect,
                })
              }
            >
              {t('chapters.bulk.cancelSelected', { n: selection.toCancel.length })}
            </Button>
          ) : null}

          {selection.toDelete.length > 0 ? (
            <Button
              tone="danger"
              small
              disabled={bulkBusy}
              onClick={() =>
                deleteDownload.mutate(selection.toDelete, {
                  onSuccess: exitSelect,
                })
              }
            >
              {t('chapters.bulk.deleteSelected', { n: selection.toDelete.length })}
            </Button>
          ) : null}

          <Button tone="ghost" small onClick={exitSelect} disabled={bulkBusy}>
            {t('chapters.bulk.done')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 px-6 py-3">
          <h2 className="font-display text-[15px] text-txt">
            {tp('manga.chapters', chapters.length)}
            {filtered ? (
              <span className="tnum ms-2 text-xs font-normal text-txt3">
                ({visibleChapters.length}/{chapters.length})
              </span>
            ) : null}
          </h2>
          {onUpdate ? (
            fetching ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-txt3">
                <RefreshIcon className="h-3.5 w-3.5 animate-spin" />
                {t('manga.fetching')}
              </span>
            ) : (
              <>
                <Button tone="ghost" small onClick={onUpdate} disabled={!canUpdate}>
                  <RefreshIcon className="h-3.5 w-3.5" />
                  {t('library.update')}
                </Button>
                {updateOutcome?.kind === 'added' ? (
                  <span className="tnum rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent">
                    {tp('manga.update.added', updateOutcome.count)}
                  </span>
                ) : updateOutcome?.kind === 'upToDate' ? (
                  <span className="text-xs text-txt3">{t('manga.update.upToDate')}</span>
                ) : lastFetchedAt ? (
                  <span className="tnum text-xs text-txt3">
                    {t('library.updatedAt', { date: formatDateTime(lastFetchedAt) })}
                  </span>
                ) : null}
              </>
            )
          ) : fetching ? (
            <span className="text-xs text-txt3">{t('manga.fetching')}</span>
          ) : null}

          <div className="flex-1" />

          {chapters.length > 0 ? (
            <>
              <ChapterViewMenu
                filters={filters}
                onToggleFilter={toggleFilter}
                onResetFilters={resetFilters}
              />

              <div className="relative">
                <Button
                  tone="ghost"
                  small
                  onClick={() => setMenuOpen((v) => !v)}
                  disabled={bulkBusy}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                >
                  <DownloadIcon className="h-4 w-4" />
                  {t('chapters.bulk.button')}
                </Button>

                {menuOpen ? (
                  <>
                    <button
                      aria-label={t('filters.close')}
                      onClick={() => setMenuOpen(false)}
                      className="fixed inset-0 z-10 cursor-default"
                    />
                    <div
                      role="menu"
                      className="absolute end-0 z-20 mt-2 w-60 rounded-panel bg-raised p-1.5 shadow-2xl shadow-black/60 ring-1 ring-line"
                    >
                      <button
                        role="menuitem"
                        disabled={unreadToDownload.length === 0 || bulkBusy}
                        onClick={() => {
                          setMenuOpen(false)
                          download.mutate(unreadToDownload)
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-card px-3 py-2 text-start text-[13px] text-txt transition hover:bg-raised2 disabled:pointer-events-none disabled:opacity-40"
                      >
                        <span>{t('chapters.bulk.unread')}</span>
                        <span className="tnum text-xs text-txt3">{unreadToDownload.length}</span>
                      </button>

                      <button
                        role="menuitem"
                        disabled={allToDownload.length === 0 || bulkBusy}
                        onClick={() => {
                          setMenuOpen(false)
                          download.mutate(allToDownload)
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-card px-3 py-2 text-start text-[13px] text-txt transition hover:bg-raised2 disabled:pointer-events-none disabled:opacity-40"
                      >
                        <span>{t('chapters.bulk.all')}</span>
                        <span className="tnum text-xs text-txt3">{allToDownload.length}</span>
                      </button>

                      <button
                        role="menuitem"
                        disabled={visibleChapters.length === 0}
                        onClick={() => {
                          setMenuOpen(false)
                          setSelecting(true)
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-card px-3 py-2 text-start text-[13px] text-txt transition hover:bg-raised2 disabled:pointer-events-none disabled:opacity-40"
                      >
                        <span>{t('chapters.bulk.select')}</span>
                      </button>

                      {queuedInList.length > 0 || downloadedInList.length > 0 ? (
                        <div className="my-1 border-t border-line" />
                      ) : null}

                      {queuedInList.length > 0 ? (
                        <button
                          role="menuitem"
                          disabled={bulkBusy}
                          onClick={() => {
                            setMenuOpen(false)
                            cancel.mutate(queuedInList)
                          }}
                          className="flex w-full items-center justify-between gap-3 rounded-card px-3 py-2 text-start text-[13px] text-txt2 transition hover:bg-raised2 hover:text-danger disabled:pointer-events-none disabled:opacity-40"
                        >
                          <span>{t('chapters.bulk.cancelQueued')}</span>
                          <span className="tnum text-xs text-txt3">{queuedInList.length}</span>
                        </button>
                      ) : null}

                      {downloadedInList.length > 0 ? (
                        <button
                          role="menuitem"
                          disabled={bulkBusy}
                          onClick={() => {
                            setMenuOpen(false)
                            setConfirmDeleteIds(downloadedInList)
                          }}
                          className="flex w-full items-center justify-between gap-3 rounded-card px-3 py-2 text-start text-[13px] text-txt2 transition hover:bg-raised2 hover:text-danger disabled:pointer-events-none disabled:opacity-40"
                        >
                          <span>{t('chapters.bulk.deleteAll')}</span>
                          <span className="tnum text-xs text-txt3">{downloadedInList.length}</span>
                        </button>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
      )}

      {error ? (
        <div>
          <ErrorNote>{error}</ErrorNote>
          {onRetry ? (
            <div className="px-6 pb-3">
              <Button small tone="neutral" disabled={fetching} onClick={onRetry}>
                {t('chapters.retry')}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
      {actionError ? <ErrorNote>{errorMessage(actionError)}</ErrorNote> : null}

      {chapters.length === 0 ? (
        noChapters ? (
          <div className="space-y-2.5 px-6 py-4 text-[13px] text-txt3">
            <p className="max-w-xl leading-relaxed">{t('chapters.noChapters')}</p>
            {onRetry ? (
              <Button small tone="ghost" disabled={fetching} onClick={onRetry}>
                {t('chapters.retry')}
              </Button>
            ) : null}
          </div>
        ) : error || fetching ? null : (
          <p className="px-6 py-4 text-[13px] text-txt3">{t('chapters.empty')}</p>
        )
      ) : visibleChapters.length === 0 ? (
        <p className="px-6 py-4 text-[13px] text-txt3">
          {t('chapters.filter.empty')}{' '}
          <button
            onClick={resetFilters}
            className="font-medium text-accent hover:underline"
          >
            {t('chapters.filter.clear')}
          </button>
        </p>
      ) : (
        <ul className={`pb-6 ${selecting ? 'select-none' : ''}`}>
          {visibleChapters.map((c) => {
            const queued = byChapter.get(c.id)
            const isSelected = selecting && selected.has(c.id)
            const rowBusy = pendingIds.has(c.id)

            return (
              <li
                key={c.id}
                onContextMenu={(e) => {
                  e.preventDefault()
                  if (!selecting) enterSelect(c.id)
                  else toggleSelected(c.id, e.shiftKey)
                }}
                className={`group flex items-center gap-2 pe-4 transition ${
                  isSelected ? 'bg-accent/8 hover:bg-accent/12' : 'hover:bg-raised/70'
                }`}
              >
                <button
                  onMouseDown={(e) => {
                    if (e.shiftKey) e.preventDefault()
                  }}
                  onClick={(e) => {
                    if (selecting) toggleSelected(c.id, e.shiftKey)
                    else if (e.shiftKey) enterSelect(c.id)
                    else
                      navigate(`/manga/${mangaId}/chapter/${c.id}`, {
                        state: { fromManga: true },
                      })
                  }}
                  role={selecting ? 'checkbox' : undefined}
                  aria-checked={selecting ? isSelected : undefined}
                  className="flex min-w-0 flex-1 items-center gap-3 py-2.5 ps-6 text-start"
                >
                  {selecting ? (
                    <span
                      aria-hidden="true"
                      className={`grid h-4 w-4 shrink-0 place-items-center rounded-[5px] text-[10px] leading-none transition ${
                        isSelected
                          ? 'bg-accent text-accent-ink'
                          : 'ring-1 ring-line ring-inset'
                      }`}
                    >
                      {isSelected ? '✓' : ''}
                    </span>
                  ) : (
                    /* The dot is the only "new" signal in the list; a read chapter
                       gets no mark at all, it just loses the emphasis on its text. */
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        c.isRead ? 'bg-transparent' : 'bg-accent'
                      }`}
                      aria-hidden="true"
                    />
                  )}

                  <span className="min-w-0 flex-1">
                    {display.titleMode === 'chapterNumber' && c.chapterNumber >= 0 ? (
                      <span
                        className={`tnum block truncate text-[13px] ${c.isRead ? 'text-txt3' : 'text-txt'}`}
                        title={c.name}
                      >
                        {chapterLabel(c.chapterNumber)}
                      </span>
                    ) : (
                      <span
                        className={`block truncate text-[13px] ${c.isRead ? 'text-txt3' : 'text-txt'}`}
                        title={c.name}
                      >
                        {c.name}
                      </span>
                    )}
                    <span className="mt-0.5 flex gap-2 text-[11px] text-txt3">
                      {display.titleMode === 'source' || c.chapterNumber < 0 ? (
                        <span className="tnum">{chapterLabel(c.chapterNumber)}</span>
                      ) : null}
                      {c.scanlator ? (
                        <span className="truncate">
                          {display.titleMode === 'source' || c.chapterNumber < 0 ? '· ' : ''}
                          {c.scanlator}
                        </span>
                      ) : null}
                      {formatDate(c.uploadDate) ? (
                        <span className="tnum">
                          {display.titleMode === 'source' || c.chapterNumber < 0 || c.scanlator
                            ? '· '
                            : ''}
                          {formatDate(c.uploadDate)}
                        </span>
                      ) : null}
                      {/* Partial progress only means something if it is unfinished. */}
                      {!c.isRead && c.lastPageRead > 0 ? (
                        <span className="tnum text-accent">
                          {c.pageCount > 0
                            ? t('chapters.pageOf', { n: c.lastPageRead + 1, total: c.pageCount })
                            : t('chapters.page', { n: c.lastPageRead + 1 })}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </button>

                {queued ? (
                  <span
                    className={`tnum w-16 shrink-0 text-end text-[11px] ${
                      queued.state === 'ERROR' ? 'text-danger' : 'text-accent'
                    }`}
                  >
                    {queued.state === 'DOWNLOADING'
                      ? `${Math.round((queued.progress ?? 0) * 100)}%`
                      : queued.state === 'ERROR'
                        ? t('downloads.state.ERROR')
                        : t('downloads.state.QUEUED')}
                  </span>
                ) : c.isDownloaded ? (
                  <span className="w-16 shrink-0 text-end text-[11px] text-txt3">
                    {t('chapters.downloaded')}
                  </span>
                ) : (
                  <span className="w-16 shrink-0" />
                )}

                {selecting ? null : (
                  <>
                    {queued?.state === 'ERROR' ? (
                      <IconButton
                        label={t('chapters.retryDownload')}
                        onClick={() => retry.mutate([c.id])}
                        disabled={rowBusy}
                      >
                        <RefreshIcon />
                      </IconButton>
                    ) : null}

                    {queued ? (
                      <IconButton
                        label={t('chapters.cancelDownload')}
                        onClick={() => cancel.mutate([c.id])}
                        disabled={rowBusy}
                        className="hover:text-danger"
                      >
                        <CloseIcon />
                      </IconButton>
                    ) : c.isDownloaded ? (
                      <IconButton
                        label={t('chapters.deleteDownload')}
                        onClick={() => deleteDownload.mutate([c.id])}
                        disabled={rowBusy}
                        className="hover:text-danger"
                      >
                        <TrashIcon />
                      </IconButton>
                    ) : (
                      <IconButton
                        label={t('chapters.download')}
                        onClick={() => download.mutate([c.id])}
                        disabled={rowBusy}
                      >
                        <DownloadIcon />
                      </IconButton>
                    )}

                    <IconButton
                      label={c.isBookmarked ? t('chapters.unbookmark') : t('chapters.bookmark')}
                      onClick={() =>
                        toggleBookmark.mutate({ id: c.id, isBookmarked: !c.isBookmarked })
                      }
                      disabled={rowBusy}
                      className={c.isBookmarked ? 'text-accent' : ''}
                    >
                      <BookmarkIcon filled={c.isBookmarked} />
                    </IconButton>

                    <IconButton
                      label={c.isRead ? t('chapters.markUnread') : t('chapters.markRead')}
                      onClick={() => toggleRead.mutate({ id: c.id, isRead: !c.isRead })}
                      disabled={toggleRead.isPending}
                      className={c.isRead ? 'text-accent' : ''}
                    >
                      <CheckIcon />
                    </IconButton>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <dialog
        ref={confirmDialog}
        onClose={() => setConfirmDeleteIds(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setConfirmDeleteIds(null)
        }}
        className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-panel bg-raised p-0 text-txt shadow-2xl shadow-black/60 ring-1 ring-line backdrop:bg-black/60"
      >
        {confirmDeleteIds ? (
          <div className="space-y-4 p-5 text-[13px]">
            <h3 className="font-display text-lg">{t('chapters.bulk.deleteAll')}</h3>
            <p className="tnum leading-relaxed text-txt2">
              {tp('chapters.bulk.confirmDeleteAll', confirmDeleteIds.length)}
            </p>
            <div className="flex justify-end gap-2">
              <Button onClick={() => setConfirmDeleteIds(null)}>
                {t('chapters.bulk.cancel')}
              </Button>
              <Button
                tone="danger"
                autoFocus
                onClick={() => {
                  const ids = confirmDeleteIds
                  setConfirmDeleteIds(null)
                  deleteDownload.mutate(ids)
                }}
              >
                {t('chapters.bulk.deleteSelected', { n: confirmDeleteIds.length })}
              </Button>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  )
}
