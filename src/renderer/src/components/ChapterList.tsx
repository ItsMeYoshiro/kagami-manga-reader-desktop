import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { chapterLabel, errorMessage, formatDate } from '@/lib/format'
import { useDownloads } from '@/lib/downloads/DownloadsProvider'
import {
  chaptersToDownload,
  downloadedChapterIds,
  filterChapters,
  partitionSelection,
  queuedChapterIds,
  toggleSelectionRange,
  type ChapterFilters,
} from '@/lib/downloads/batch'
import { cancelDownloads, retryDownloads } from '@/lib/downloads/actions'
import { Button, ErrorNote, IconButton } from '@/components/ui'
import {
  CheckIcon,
  CloseIcon,
  DownloadIcon,
  FilterIcon,
  RefreshIcon,
  TrashIcon,
} from '@/components/ui/Icons'
import { useLanguage } from '@/lib/i18n'
import { UPDATE_CHAPTER_MUTATION } from '@/lib/gql/operations/manga'
import {
  DELETE_DOWNLOADS_MUTATION,
  ENQUEUE_DOWNLOADS_MUTATION,
} from '@/lib/gql/operations/downloads'
import type { MangaDetailQuery, UpdateChapterMutation } from '@/lib/gql/generated/graphql'

type Chapter = NonNullable<MangaDetailQuery['manga']>['chapters']['nodes'][number]

const NO_FILTERS: ChapterFilters = { downloadedOnly: false }

export function ChapterList({
  mangaId,
  chapters,
  fetching = false,
  error = null,
  noChapters = false,
  onRetry,
}: {
  mangaId: number
  chapters: Chapter[]
  fetching?: boolean
  error?: string | null
  noChapters?: boolean
  onRetry?: () => void
}): React.ReactNode {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { t, tp } = useLanguage()
  const { byChapter, refresh } = useDownloads()

  const [menuOpen, setMenuOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [filters, setFilters] = useState<ChapterFilters>(NO_FILTERS)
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

  const exitSelect = (): void => {
    setSelecting(false)
    setSelected(new Set())
    anchorId.current = null
  }

  // Navigating to a different title must not carry selection or filter state across.
  useEffect(() => {
    setMenuOpen(false)
    setFilterOpen(false)
    setFilters(NO_FILTERS)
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
  }

  const toggleRead = useMutation({
    mutationFn: (vars: { id: number; isRead: boolean }) =>
      request<UpdateChapterMutation>(UPDATE_CHAPTER_MUTATION, vars),
    onSuccess: invalidate,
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

  const visibleChapters = useMemo(() => filterChapters(chapters, filters), [chapters, filters])
  const visibleIds = useMemo(() => visibleChapters.map((c) => c.id), [visibleChapters])
  const queuedIds = useMemo(() => new Set(byChapter.keys()), [byChapter])

  const unreadToDownload = useMemo(
    () => chaptersToDownload(chapters, queuedIds, 'unread'),
    [chapters, queuedIds],
  )
  const allToDownload = useMemo(
    () => chaptersToDownload(chapters, queuedIds, 'all'),
    [chapters, queuedIds],
  )
  const visibleUnreadToDownload = useMemo(
    () => chaptersToDownload(visibleChapters, queuedIds, 'unread'),
    [visibleChapters, queuedIds],
  )
  const downloadedInList = useMemo(() => downloadedChapterIds(chapters), [chapters])
  const queuedInList = useMemo(
    () => queuedChapterIds(chapters, queuedIds),
    [chapters, queuedIds],
  )
  const selection = useMemo(
    () => partitionSelection(visibleChapters, selected, queuedIds),
    [visibleChapters, selected, queuedIds],
  )

  const activeFilterCount = filters.downloadedOnly ? 1 : 0

  const toggleSelected = (id: number, shiftKey: boolean): void => {
    setSelected((prev) => toggleSelectionRange(visibleIds, prev, anchorId.current, id, shiftKey))
    anchorId.current = id
  }

  const bulkBusy =
    download.isPending || cancel.isPending || retry.isPending || deleteDownload.isPending
  const actionError = download.error ?? cancel.error ?? retry.error ?? deleteDownload.error

  return (
    <>
      {selecting ? (
        <div className="flex flex-wrap items-center gap-2 px-6 py-3">
          <span className="tnum text-[13px] font-medium text-txt">
            {tp('chapters.bulk.selected', selected.size)}
          </span>
          <button
            onClick={() => {
              setSelected(new Set(visibleUnreadToDownload))
              anchorId.current = null
            }}
            disabled={visibleUnreadToDownload.length === 0}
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
          </h2>
          {fetching ? <span className="text-xs text-txt3">{t('manga.fetching')}</span> : null}

          <div className="flex-1" />

          {chapters.length > 0 ? (
            <>
              <div className="relative">
                <Button
                  tone="ghost"
                  small
                  onClick={() => {
                    setMenuOpen(false)
                    setFilterOpen((v) => !v)
                  }}
                  title={t('chapters.filter.title')}
                >
                  <FilterIcon />
                  {activeFilterCount > 0
                    ? t('filters.buttonCount', { n: activeFilterCount })
                    : t('filters.button')}
                </Button>

                {filterOpen ? (
                  <>
                    <button
                      aria-label={t('filters.close')}
                      onClick={() => setFilterOpen(false)}
                      className="fixed inset-0 z-10 cursor-default"
                    />
                    <div className="absolute end-0 z-20 mt-2 w-68 rounded-panel bg-raised p-3 shadow-2xl shadow-black/60 ring-1 ring-line">
                      <label className="flex cursor-pointer items-start gap-2.5 rounded-card px-2 py-2 transition hover:bg-raised2">
                        <input
                          type="checkbox"
                          checked={filters.downloadedOnly}
                          onChange={(e) =>
                            setFilters((f) => ({ ...f, downloadedOnly: e.target.checked }))
                          }
                          className="mt-0.5 h-4 w-4 accent-[var(--color-accent)]"
                        />
                        <span className="min-w-0">
                          <span className="block text-[13px] text-txt">
                            {t('chapters.filter.downloadedOnly')}
                          </span>
                          <span className="block text-[11px] leading-snug text-txt3">
                            {t('chapters.filter.downloadedOnlyHelp')}
                          </span>
                        </span>
                      </label>
                    </div>
                  </>
                ) : null}
              </div>

              <div className="relative">
                <Button
                  tone="ghost"
                  small
                  onClick={() => {
                    setFilterOpen(false)
                    setMenuOpen((v) => !v)
                  }}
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
            onClick={() => setFilters(NO_FILTERS)}
            className="font-medium text-accent hover:underline"
          >
            {t('chapters.filter.clear')}
          </button>
        </p>
      ) : (
        <ul className="pb-6">
          {visibleChapters.map((c) => {
            const queued = byChapter.get(c.id)
            const isSelected = selecting && selected.has(c.id)
            const rowBusy = pendingIds.has(c.id)

            return (
              <li
                key={c.id}
                className={`group flex items-center gap-2 pe-4 transition ${
                  isSelected ? 'bg-accent/8 hover:bg-accent/12' : 'hover:bg-raised/70'
                }`}
              >
                <button
                  onClick={(e) =>
                    selecting
                      ? toggleSelected(c.id, e.shiftKey)
                      : navigate(`/manga/${mangaId}/chapter/${c.id}`)
                  }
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
                    <span
                      className={`block truncate text-[13px] ${c.isRead ? 'text-txt3' : 'text-txt'}`}
                      title={c.name}
                    >
                      {c.name}
                    </span>
                    <span className="mt-0.5 flex gap-2 text-[11px] text-txt3">
                      <span className="tnum">{chapterLabel(c.chapterNumber)}</span>
                      {c.scanlator ? <span className="truncate">· {c.scanlator}</span> : null}
                      {formatDate(c.uploadDate) ? (
                        <span className="tnum">· {formatDate(c.uploadDate)}</span>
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
