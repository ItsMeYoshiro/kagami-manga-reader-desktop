import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { assetUrl, request } from '@/lib/gql/client'
import { useDownloads } from '@/lib/downloads/DownloadsProvider'
import { cancelDownloads, retryDownloads } from '@/lib/downloads/actions'
import { useLibraryUpdate } from '@/lib/library/LibraryUpdateProvider'
import {
  groupUpdateEntries,
  isInitialImportChapter,
  type UpdateChapterItem,
} from '@/lib/updates/feed'
import { syncTrackProgress } from '@/lib/trackers/sync'
import { chapterLabel, errorMessage, formatDate, formatDateTime } from '@/lib/format'
import { UpdateFilters } from '@/components/UpdateFilters'
import {
  Button,
  EmptyState,
  ErrorNote,
  IconButton,
  ScreenTitle,
  TopBar,
} from '@/components/ui'
import {
  CheckIcon,
  CloseIcon,
  DownloadIcon,
  LibraryIcon,
  RefreshIcon,
  TrashIcon,
} from '@/components/ui/Icons'
import { useLanguage } from '@/lib/i18n'
import { UPDATES_CHAPTERS_QUERY } from '@/lib/gql/operations/updates'
import {
  STOP_UPDATE_MUTATION,
  UPDATE_LIBRARY_MUTATION,
} from '@/lib/gql/operations/libraryUpdate'
import { UPDATE_CHAPTER_MUTATION } from '@/lib/gql/operations/manga'
import {
  DELETE_DOWNLOADS_MUTATION,
  ENQUEUE_DOWNLOADS_MUTATION,
} from '@/lib/gql/operations/downloads'
import type {
  UpdateChapterMutation,
  UpdateLibraryMutation,
  UpdatesChaptersQuery,
} from '@/lib/gql/generated/graphql'

// Raw server batch size and bounded scan budget per page load. Because initial
// imports are filtered client-side (Suwayomi GraphQL cannot compare fetchedAt
// against manga.inLibraryAt in a filter), a newly added long series can occupy
// several raw batches at the top of FETCHED_AT DESC; scanning a bounded window
// avoids returning an empty page while real updates sit right underneath.
const BATCH_SIZE = 100
const TARGET_VISIBLE = 40
const MAX_SCAN_BATCHES = 10

function CoverThumb({
  title,
  thumbnailUrl,
  onClick,
}: {
  title: string
  thumbnailUrl?: string | null
  onClick: () => void
}): React.ReactNode {
  const [failed, setFailed] = useState(false)
  const showImage = Boolean(thumbnailUrl) && !failed

  return (
    <button
      onClick={onClick}
      aria-label={title}
      title={title}
      className="h-14 w-10 shrink-0 overflow-hidden rounded-md bg-raised2 ring-1 ring-white/8 transition hover:ring-accent focus-visible:ring-accent"
    >
      {showImage ? (
        <img
          src={assetUrl(thumbnailUrl)}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="grid h-full w-full place-items-center text-txt3/40">
          <LibraryIcon className="h-4 w-4" />
        </span>
      )}
    </button>
  )
}

export function Updates(): React.ReactNode {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { t, tp } = useLanguage()
  const { byChapter, refresh } = useDownloads()
  const { running, done, total, skipped, lastUpdate, connected } = useLibraryUpdate()

  const [pendingIds, setPendingIds] = useState<Set<number>>(() => new Set())
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())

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

  const toggleExpanded = (key: string): void => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const feed = useInfiniteQuery({
    queryKey: ['updates'],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let offset = pageParam
      let hasNextPage = true
      const nodes: UpdateChapterItem[] = []

      for (
        let scanned = 0;
        scanned < MAX_SCAN_BATCHES && hasNextPage && nodes.length < TARGET_VISIBLE;
        scanned++
      ) {
        const res = await request<UpdatesChaptersQuery>(UPDATES_CHAPTERS_QUERY, {
          first: BATCH_SIZE,
          offset,
        })
        const batch = res.chapters.nodes
        for (const ch of batch) {
          if (!isInitialImportChapter(ch)) nodes.push(ch)
        }
        offset += batch.length
        hasNextPage = res.chapters.pageInfo.hasNextPage && batch.length > 0
      }

      return { nodes, nextOffset: offset, hasNextPage }
    },
    getNextPageParam: (lastPage) => (lastPage.hasNextPage ? lastPage.nextOffset : undefined),
  })

  const invalidate = (mangaId?: number): void => {
    void qc.invalidateQueries({ queryKey: ['updates'] })
    void qc.invalidateQueries({ queryKey: ['library'] })
    if (mangaId !== undefined) void qc.invalidateQueries({ queryKey: ['manga', mangaId] })
    else void qc.invalidateQueries({ queryKey: ['manga'] })
  }

  const update = useMutation({
    mutationFn: () => request<UpdateLibraryMutation>(UPDATE_LIBRARY_MUTATION),
    onSuccess: () => invalidate(),
  })
  const stop = useMutation({ mutationFn: () => request(STOP_UPDATE_MUTATION) })

  const toggleRead = useMutation({
    mutationFn: (vars: { id: number; mangaId: number; isRead: boolean }) =>
      request<UpdateChapterMutation>(UPDATE_CHAPTER_MUTATION, {
        id: vars.id,
        isRead: vars.isRead,
      }),
    onMutate: (vars) => markPending([vars.id], true),
    onSuccess: (_data, vars) => {
      invalidate(vars.mangaId)
      if (vars.isRead) syncTrackProgress(vars.mangaId, qc)
    },
    onSettled: (_data, _err, vars) => markPending([vars.id], false),
  })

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
    mutationFn: (vars: { ids: number[]; mangaId: number }) =>
      request(DELETE_DOWNLOADS_MUTATION, { ids: vars.ids }),
    onMutate: (vars) => markPending(vars.ids, true),
    onSuccess: (_data, vars) => invalidate(vars.mangaId),
    onSettled: (_data, _err, vars) => markPending(vars.ids, false),
  })

  const chapters = useMemo(() => {
    const seen = new Set<number>()
    const out: UpdateChapterItem[] = []
    for (const page of feed.data?.pages ?? []) {
      for (const ch of page.nodes) {
        if (seen.has(ch.id)) continue
        seen.add(ch.id)
        out.push(ch)
      }
    }
    return out
  }, [feed.data])

  const groups = useMemo(() => groupUpdateEntries(chapters), [chapters])
  const pct = total > 0 ? Math.round((done / total) * 100) : 0
  const actionError =
    update.error ??
    stop.error ??
    toggleRead.error ??
    download.error ??
    cancel.error ??
    retry.error ??
    deleteDownload.error

  const renderChapterActions = (ch: UpdateChapterItem): React.ReactNode => {
    const queued = byChapter.get(ch.id)
    const rowBusy = pendingIds.has(ch.id)
    return (
      <div className="flex shrink-0 items-center gap-1">
        {queued ? (
          <span
            className={`tnum w-16 text-end text-[11px] ${
              queued.state === 'ERROR' ? 'text-danger' : 'text-accent'
            }`}
          >
            {queued.state === 'DOWNLOADING'
              ? `${Math.round((queued.progress ?? 0) * 100)}%`
              : queued.state === 'ERROR'
                ? t('downloads.state.ERROR')
                : t('downloads.state.QUEUED')}
          </span>
        ) : ch.isDownloaded ? (
          <span className="w-16 text-end text-[11px] text-txt3">{t('chapters.downloaded')}</span>
        ) : null}

        {queued?.state === 'ERROR' ? (
          <IconButton
            label={t('chapters.retryDownload')}
            onClick={() => retry.mutate([ch.id])}
            disabled={rowBusy}
          >
            <RefreshIcon />
          </IconButton>
        ) : null}

        {queued ? (
          <IconButton
            label={t('chapters.cancelDownload')}
            onClick={() => cancel.mutate([ch.id])}
            disabled={rowBusy}
            className="hover:text-danger"
          >
            <CloseIcon />
          </IconButton>
        ) : ch.isDownloaded ? (
          <IconButton
            label={t('chapters.deleteDownload')}
            onClick={() => deleteDownload.mutate({ ids: [ch.id], mangaId: ch.manga.id })}
            disabled={rowBusy}
            className="hover:text-danger"
          >
            <TrashIcon />
          </IconButton>
        ) : (
          <IconButton
            label={t('chapters.download')}
            onClick={() => download.mutate([ch.id])}
            disabled={rowBusy}
          >
            <DownloadIcon />
          </IconButton>
        )}

        <IconButton
          label={ch.isRead ? t('chapters.markUnread') : t('chapters.markRead')}
          onClick={() =>
            toggleRead.mutate({ id: ch.id, mangaId: ch.manga.id, isRead: !ch.isRead })
          }
          disabled={rowBusy}
          className={ch.isRead ? 'text-accent' : ''}
        >
          <CheckIcon />
        </IconButton>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <TopBar>
        <ScreenTitle>{t('updates.title')}</ScreenTitle>

        <div className="flex-1" />

        {running ? (
          <>
            <div className="h-1 w-32 overflow-hidden rounded-full bg-raised2">
              <div
                className="h-full rounded-full bg-accent transition-[width]"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="tnum text-xs text-txt3">
              {done}/{total}
              {skipped > 0 ? ` ${t('library.skipped', { n: skipped })}` : ''}
            </span>
            <Button tone="danger" small onClick={() => stop.mutate()} disabled={stop.isPending}>
              {t('library.stop')}
            </Button>
          </>
        ) : (
          <>
            <span className="text-xs text-txt3" title={connected ? undefined : t('library.offline')}>
              {lastUpdate && lastUpdate !== '0'
                ? t('library.updatedAt', { date: formatDateTime(lastUpdate) })
                : t('library.neverUpdated')}
            </span>
            <UpdateFilters />
            <Button
              tone="primary"
              small
              onClick={() => update.mutate()}
              disabled={update.isPending}
            >
              <RefreshIcon />
              {update.isPending ? t('library.starting') : t('library.update')}
            </Button>
          </>
        )}
      </TopBar>

      {feed.error ? <ErrorNote>{errorMessage(feed.error)}</ErrorNote> : null}
      {actionError ? <ErrorNote>{errorMessage(actionError)}</ErrorNote> : null}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {feed.isLoading ? (
          <p className="p-8 text-[13px] text-txt3">{t('updates.loading')}</p>
        ) : groups.length === 0 ? (
          <EmptyState
            title={t('updates.empty.title')}
            body={t('updates.empty.body')}
            action={
              feed.hasNextPage ? (
                <Button
                  tone="neutral"
                  disabled={feed.isFetchingNextPage}
                  onClick={() => void feed.fetchNextPage()}
                >
                  {feed.isFetchingNextPage ? t('updates.loadingMore') : t('updates.loadMore')}
                </Button>
              ) : (
                <Button tone="primary" onClick={() => navigate('/library')}>
                  {t('downloads.empty.action')}
                </Button>
              )
            }
          />
        ) : (
          <div className="mx-auto max-w-[960px] px-6 py-4">
            {groups.map((group) => {
              const heading =
                group.kind === 'today'
                  ? t('updates.today')
                  : group.kind === 'yesterday'
                    ? t('updates.yesterday')
                    : formatDate(String(group.timestampMs))

              return (
                <section key={group.dayKey} className="mb-5 last:mb-2">
                  <h2 className="tnum px-1 pb-2 text-xs font-medium text-txt3">{heading}</h2>

                  <ul className="space-y-1.5">
                    {group.entries.map((cluster) => {
                      const primary = cluster.chapters[0]
                      const rest = cluster.chapters.slice(1)
                      const isOpen = expanded.has(cluster.key)

                      return (
                        <li key={cluster.key} className="rounded-card bg-raised px-3 py-2.5">
                          <div className="flex items-center gap-3">
                            <CoverThumb
                              title={cluster.manga.title}
                              thumbnailUrl={cluster.manga.thumbnailUrl}
                              onClick={() => navigate(`/manga/${cluster.manga.id}`)}
                            />

                            <button
                              onClick={() =>
                                navigate(`/manga/${cluster.manga.id}/chapter/${primary.id}`)
                              }
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-start"
                            >
                              <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                  primary.isRead ? 'bg-transparent' : 'bg-accent'
                                }`}
                                aria-hidden="true"
                              />
                              <span className="min-w-0 flex-1">
                                <span
                                  className={`block truncate text-[13px] font-medium ${
                                    cluster.unreadCount === 0 ? 'text-txt2' : 'text-txt'
                                  }`}
                                >
                                  {cluster.manga.title}
                                </span>
                                <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-txt3">
                                  {primary.chapterNumber >= 0 ? (
                                    <span className="tnum shrink-0">
                                      {chapterLabel(primary.chapterNumber)}
                                    </span>
                                  ) : null}
                                  <span className="truncate">
                                    {primary.chapterNumber >= 0 ? '· ' : ''}
                                    {primary.name}
                                  </span>
                                  {primary.scanlator ? (
                                    <span className="truncate">· {primary.scanlator}</span>
                                  ) : null}
                                  {!primary.isRead && primary.lastPageRead > 0 ? (
                                    <span className="tnum shrink-0 text-accent">
                                      ·{' '}
                                      {primary.pageCount > 0
                                        ? t('chapters.pageOf', {
                                            n: primary.lastPageRead + 1,
                                            total: primary.pageCount,
                                          })
                                        : t('chapters.page', { n: primary.lastPageRead + 1 })}
                                    </span>
                                  ) : null}
                                </span>
                              </span>
                            </button>

                            {rest.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => toggleExpanded(cluster.key)}
                                aria-expanded={isOpen}
                                className="tnum shrink-0 rounded-full bg-raised2 px-2.5 py-1 text-[11px] font-medium text-txt2 transition hover:bg-line hover:text-txt"
                              >
                                {isOpen
                                  ? t('updates.showLess')
                                  : tp('updates.more', rest.length)}
                              </button>
                            ) : null}

                            {renderChapterActions(primary)}
                          </div>

                          {isOpen && rest.length > 0 ? (
                            <ul className="mt-2 space-y-1 border-t border-line/50 pt-2 ps-13">
                              {rest.map((ch) => (
                                <li
                                  key={ch.id}
                                  className="flex items-center gap-2 rounded-lg px-2 py-1 transition hover:bg-raised2/60"
                                >
                                  <button
                                    onClick={() =>
                                      navigate(`/manga/${cluster.manga.id}/chapter/${ch.id}`)
                                    }
                                    className="flex min-w-0 flex-1 items-center gap-2 text-start"
                                  >
                                    <span
                                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                        ch.isRead ? 'bg-transparent' : 'bg-accent'
                                      }`}
                                      aria-hidden="true"
                                    />
                                    <span
                                      className={`truncate text-xs ${
                                        ch.isRead ? 'text-txt3' : 'text-txt'
                                      }`}
                                    >
                                      {ch.chapterNumber >= 0 ? (
                                        <span className="tnum me-1.5">
                                          {chapterLabel(ch.chapterNumber)} ·
                                        </span>
                                      ) : null}
                                      {ch.name}
                                    </span>
                                  </button>
                                  {renderChapterActions(ch)}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })}

            {feed.hasNextPage ? (
              <div className="flex justify-center pt-2 pb-6">
                <Button
                  tone="neutral"
                  small
                  disabled={feed.isFetchingNextPage}
                  onClick={() => void feed.fetchNextPage()}
                >
                  {feed.isFetchingNextPage ? t('updates.loadingMore') : t('updates.loadMore')}
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}
