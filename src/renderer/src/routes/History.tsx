import { useDeferredValue, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useInfiniteQuery } from '@tanstack/react-query'
import { assetUrl, request } from '@/lib/gql/client'
import {
  dedupeHistoryByManga,
  filterHistoryEntries,
  groupHistoryByDay,
  historyAfterCursor,
  isHistoryEntryHidden,
  toEpochMillis,
  type HistoryChapterItem,
} from '@/lib/history/entries'
import { clearAllHistory, hideMangaFromHistory, useHistoryHide } from '@/lib/history/hideStore'
import { chapterLabel, errorMessage, formatDate } from '@/lib/format'
import { useLanguage } from '@/lib/i18n'
import {
  Button,
  EmptyState,
  ErrorNote,
  IconButton,
  ScreenTitle,
  SearchField,
  TopBar,
} from '@/components/ui'
import { CloseIcon, LibraryIcon, TrashIcon } from '@/components/ui/Icons'
import { HISTORY_CHAPTERS_QUERY } from '@/lib/gql/operations/history'
import type { HistoryChaptersQuery } from '@/lib/gql/generated/graphql'

const BATCH_SIZE = 50
const TARGET_MANGAS = 25
const MAX_SCAN_BATCHES = 6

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

export function History(): React.ReactNode {
  const navigate = useNavigate()
  const { t, language } = useLanguage()
  const hide = useHistoryHide()
  const after = historyAfterCursor(hide.clearedBeforeMs)

  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)
  const [confirmClear, setConfirmClear] = useState(false)

  const feed = useInfiniteQuery({
    queryKey: ['history', after],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let offset = pageParam
      let hasNextPage = true
      const nodes: HistoryChapterItem[] = []
      const distinctManga = new Set<number>()

      // A binge-reading session can produce dozens of consecutive chapters from
      // one title; scan a bounded number of raw batches so one page load still
      // yields a useful set of distinct titles.
      for (
        let scanned = 0;
        scanned < MAX_SCAN_BATCHES && hasNextPage && distinctManga.size < TARGET_MANGAS;
        scanned++
      ) {
        const res = await request<HistoryChaptersQuery>(HISTORY_CHAPTERS_QUERY, {
          first: BATCH_SIZE,
          offset,
          after,
        })
        const batch = res.chapters.nodes
        for (const ch of batch) {
          nodes.push(ch)
          distinctManga.add(ch.manga.id)
        }
        offset += batch.length
        hasNextPage = res.chapters.pageInfo.hasNextPage && batch.length > 0
      }

      return { nodes, nextOffset: offset, hasNextPage }
    },
    getNextPageParam: (lastPage) => (lastPage.hasNextPage ? lastPage.nextOffset : undefined),
  })

  const entries = useMemo(() => {
    const visible: HistoryChapterItem[] = []
    for (const page of feed.data?.pages ?? []) {
      for (const ch of page.nodes) {
        if (isHistoryEntryHidden(ch, hide)) continue
        visible.push(ch)
      }
    }
    return dedupeHistoryByManga(visible)
  }, [feed.data, hide])

  const filtered = useMemo(() => filterHistoryEntries(entries, deferred), [entries, deferred])
  const groups = useMemo(() => groupHistoryByDay(filtered), [filtered])
  const timeFmt = useMemo(
    () => new Intl.DateTimeFormat(language, { timeStyle: 'short' }),
    [language],
  )
  const latestShownMs = useMemo(() => {
    let max = 0
    for (const e of entries) {
      const ms = toEpochMillis(e.lastReadAt)
      if (ms !== null && ms > max) max = ms
    }
    return max
  }, [entries])

  return (
    <div className="flex h-full flex-col">
      <TopBar>
        <ScreenTitle>{t('history.title')}</ScreenTitle>

        <div className="flex-1" />

        {entries.length > 0 ? (
          <>
            <div className="relative w-52">
              <SearchField
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && query) {
                    e.stopPropagation()
                    setQuery('')
                  }
                }}
                placeholder={t('history.search')}
                aria-label={t('history.search')}
                className="w-full py-1.5 pe-8 text-xs"
              />
              {query ? (
                <button
                  type="button"
                  aria-label={t('library.search.clear')}
                  onClick={() => setQuery('')}
                  className="absolute inset-y-0 end-1.5 my-auto grid h-6 w-6 place-items-center rounded-full text-txt3 transition hover:bg-raised2 hover:text-txt"
                >
                  <CloseIcon className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            {confirmClear ? (
              <div className="flex items-center gap-1.5">
                <Button
                  tone="danger"
                  small
                  onClick={() => {
                    clearAllHistory(latestShownMs)
                    setConfirmClear(false)
                    setQuery('')
                  }}
                >
                  {t('history.clearConfirm')}
                </Button>
                <Button tone="ghost" small onClick={() => setConfirmClear(false)}>
                  {t('categories.cancel')}
                </Button>
              </div>
            ) : (
              <Button tone="ghost" small onClick={() => setConfirmClear(true)}>
                <TrashIcon />
                {t('history.clear')}
              </Button>
            )}
          </>
        ) : null}
      </TopBar>

      {feed.error ? <ErrorNote>{errorMessage(feed.error)}</ErrorNote> : null}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {feed.isLoading ? (
          <p className="p-8 text-[13px] text-txt3">{t('history.loading')}</p>
        ) : entries.length === 0 ? (
          <EmptyState
            title={t('history.empty.title')}
            body={t('history.empty.body')}
            action={
              <Button tone="primary" onClick={() => navigate('/library')}>
                {t('history.empty.action')}
              </Button>
            }
          />
        ) : groups.length === 0 ? (
          <EmptyState
            title={t('history.noMatches.title')}
            body={t('history.noMatches.body')}
            action={
              <Button tone="neutral" onClick={() => setQuery('')}>
                {t('library.search.clear')}
              </Button>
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
                    {group.entries.map((entry) => {
                      const readMs = toEpochMillis(entry.lastReadAt) ?? 0
                      return (
                        <li
                          key={entry.id}
                          className="flex items-center gap-3 rounded-card bg-raised px-3 py-2.5"
                        >
                          <CoverThumb
                            title={entry.manga.title}
                            thumbnailUrl={entry.manga.thumbnailUrl}
                            onClick={() => navigate(`/manga/${entry.manga.id}`)}
                          />

                          <button
                            onClick={() =>
                              navigate(`/manga/${entry.manga.id}/chapter/${entry.id}`)
                            }
                            className="flex min-w-0 flex-1 flex-col text-start"
                          >
                            <span className="truncate text-[13px] font-medium text-txt">
                              {entry.manga.title}
                            </span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-txt3">
                              {entry.chapterNumber >= 0 ? (
                                <span className="tnum shrink-0">
                                  {chapterLabel(entry.chapterNumber)}
                                </span>
                              ) : null}
                              <span className="truncate">
                                {entry.chapterNumber >= 0 ? '· ' : ''}
                                {entry.name}
                              </span>
                              {!entry.isRead && entry.lastPageRead > 0 ? (
                                <span className="tnum shrink-0 text-accent">
                                  {entry.pageCount > 0
                                    ? t('chapters.pageOf', {
                                        n: entry.lastPageRead + 1,
                                        total: entry.pageCount,
                                      })
                                    : t('chapters.page', { n: entry.lastPageRead + 1 })}
                                </span>
                              ) : null}
                              {readMs > 0 ? (
                                <span className="tnum shrink-0">
                                  · {timeFmt.format(new Date(readMs))}
                                </span>
                              ) : null}
                            </span>
                          </button>

                          <IconButton
                            label={t('history.remove')}
                            onClick={() => hideMangaFromHistory(entry.manga.id, readMs)}
                            className="hover:text-danger"
                          >
                            <TrashIcon />
                          </IconButton>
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
