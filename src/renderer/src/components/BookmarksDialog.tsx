import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { assetUrl, request } from '@/lib/gql/client'
import {
  filterBookmarkedChapters,
  groupBookmarksByManga,
} from '@/lib/bookmarks/group'
import { chapterLabel, errorMessage } from '@/lib/format'
import { Button, ErrorNote, IconButton, SearchField } from '@/components/ui'
import { BookmarkIcon, CloseIcon, LibraryIcon } from '@/components/ui/Icons'
import { useLanguage } from '@/lib/i18n'
import {
  BOOKMARKED_CHAPTERS_QUERY,
  UPDATE_CHAPTERS_BOOKMARK_MUTATION,
} from '@/lib/gql/operations/bookmarks'
import type {
  BookmarkedChaptersQuery,
  UpdateChaptersBookmarkMutation,
} from '@/lib/gql/generated/graphql'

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
      type="button"
      onClick={onClick}
      aria-label={title}
      title={title}
      className="h-11 w-8 shrink-0 overflow-hidden rounded bg-raised2 ring-1 ring-white/8 transition hover:ring-accent focus-visible:ring-accent"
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
          <LibraryIcon className="h-3.5 w-3.5" />
        </span>
      )}
    </button>
  )
}

/**
 * Dialog for browsing and managing all bookmarked chapters across the library.
 */
export function BookmarksDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}): React.ReactNode {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { t, tp, language } = useLanguage()
  const ref = useRef<HTMLDialogElement>(null)

  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [confirmClearAll, setConfirmClearAll] = useState(false)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
    if (!open) {
      setQuery('')
      setConfirmClearAll(false)
    }
  }, [open])

  const bookmarks = useQuery({
    queryKey: ['bookmarks'],
    queryFn: () => request<BookmarkedChaptersQuery>(BOOKMARKED_CHAPTERS_QUERY),
    enabled: open,
  })

  const unbookmark = useMutation({
    mutationFn: (ids: number[]) =>
      request<UpdateChaptersBookmarkMutation>(UPDATE_CHAPTERS_BOOKMARK_MUTATION, {
        ids,
        isBookmarked: false,
      }),
    onSuccess: () => {
      setConfirmClearAll(false)
      void qc.invalidateQueries({ queryKey: ['bookmarks'] })
      void qc.invalidateQueries({ queryKey: ['library'] })
      void qc.invalidateQueries({ queryKey: ['manga'] })
    },
  })

  const chapters = bookmarks.data?.chapters.nodes ?? []
  const filtered = useMemo(
    () => filterBookmarkedChapters(chapters, deferredQuery),
    [chapters, deferredQuery],
  )
  const groups = useMemo(
    () => groupBookmarksByManga(filtered, language),
    [filtered, language],
  )

  const jumpTo = (path: string): void => {
    onClose()
    navigate(path)
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="m-auto w-[min(40rem,calc(100%-2rem))] rounded-panel bg-raised p-0 text-txt shadow-2xl shadow-black/60 ring-1 ring-line backdrop:bg-black/60"
    >
      <div className="space-y-4 p-5 text-[13px]">
        <div className="flex flex-wrap items-center gap-2">
          <BookmarkIcon filled className="h-4 w-4 text-accent" />
          <h2 className="font-display text-lg">{t('bookmarks.title')}</h2>
          {chapters.length > 0 ? (
            <span className="tnum text-xs text-txt3">{tp('manga.chapters', chapters.length)}</span>
          ) : null}
          <div className="flex-1" />
          {chapters.length > 0 ? (
            <SearchField
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('bookmarks.search')}
              className="w-52 py-1.5 text-xs"
            />
          ) : null}
        </div>

        {bookmarks.error ? <ErrorNote>{errorMessage(bookmarks.error)}</ErrorNote> : null}
        {unbookmark.error ? <ErrorNote>{errorMessage(unbookmark.error)}</ErrorNote> : null}

        <div className="max-h-[60vh] overflow-y-auto rounded-card bg-surface p-2">
          {bookmarks.isLoading ? (
            <p className="px-3 py-6 text-center text-xs text-txt3">{t('bookmarks.loading')}</p>
          ) : chapters.length === 0 ? (
            <div className="space-y-1 px-4 py-8 text-center">
              <p className="font-display text-sm text-txt">{t('bookmarks.empty.title')}</p>
              <p className="text-xs leading-relaxed text-txt3">{t('bookmarks.empty.body')}</p>
            </div>
          ) : groups.length === 0 ? (
            <div className="space-y-2 px-4 py-6 text-center">
              <p className="text-xs text-txt3">{t('library.search.emptyTitle')}</p>
              <Button tone="neutral" small onClick={() => setQuery('')}>
                {t('library.search.clear')}
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {groups.map((group) => (
                <section
                  key={group.manga.id}
                  className="rounded-card bg-raised px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <CoverThumb
                      title={group.manga.title}
                      thumbnailUrl={group.manga.thumbnailUrl}
                      onClick={() => jumpTo(`/manga/${group.manga.id}`)}
                    />
                    <button
                      type="button"
                      onClick={() => jumpTo(`/manga/${group.manga.id}`)}
                      className="min-w-0 flex-1 text-start"
                    >
                      <span className="block truncate text-[13px] font-medium text-txt transition hover:text-accent">
                        {group.manga.title}
                      </span>
                      {group.manga.source?.displayName ? (
                        <span className="block truncate text-[11px] text-txt3">
                          {group.manga.source.displayName}
                        </span>
                      ) : null}
                    </button>
                    {group.chapters.length > 1 ? (
                      <button
                        type="button"
                        disabled={unbookmark.isPending}
                        onClick={() => unbookmark.mutate(group.chapters.map((c) => c.id))}
                        className="shrink-0 rounded-full px-2.5 py-1 text-[11px] text-txt3 transition hover:bg-raised2 hover:text-danger disabled:pointer-events-none disabled:opacity-40"
                      >
                        {t('bookmarks.clearManga')}
                      </button>
                    ) : null}
                  </div>

                  <ul className="mt-2 space-y-0.5 border-t border-line/50 pt-2">
                    {group.chapters.map((ch) => (
                      <li
                        key={ch.id}
                        className="flex items-center gap-2 rounded-lg px-2 py-1 transition hover:bg-raised2/60"
                      >
                        <button
                          type="button"
                          onClick={() => jumpTo(`/manga/${group.manga.id}/chapter/${ch.id}`)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-start"
                        >
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              ch.isRead ? 'bg-transparent' : 'bg-accent'
                            }`}
                            aria-hidden="true"
                          />
                          <span
                            className={`min-w-0 flex-1 truncate text-xs ${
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
                          {!ch.isRead && ch.lastPageRead > 0 ? (
                            <span className="tnum shrink-0 text-[11px] text-accent">
                              {ch.pageCount > 0
                                ? t('chapters.pageOf', {
                                    n: ch.lastPageRead + 1,
                                    total: ch.pageCount,
                                  })
                                : t('chapters.page', { n: ch.lastPageRead + 1 })}
                            </span>
                          ) : null}
                        </button>
                        <IconButton
                          label={t('chapters.unbookmark')}
                          disabled={unbookmark.isPending}
                          onClick={() => unbookmark.mutate([ch.id])}
                          className="h-7 w-7 hover:text-danger"
                        >
                          <CloseIcon className="h-3.5 w-3.5" />
                        </IconButton>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {chapters.length > 0 ? (
            confirmClearAll ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-danger">{t('bookmarks.confirmClearAll')}</span>
                <Button
                  tone="danger"
                  small
                  disabled={unbookmark.isPending}
                  onClick={() => unbookmark.mutate(chapters.map((c) => c.id))}
                >
                  {t('bookmarks.clearAll')}
                </Button>
                <Button tone="ghost" small onClick={() => setConfirmClearAll(false)}>
                  {t('chapters.bulk.cancel')}
                </Button>
              </div>
            ) : (
              <Button
                tone="ghost"
                small
                disabled={unbookmark.isPending}
                onClick={() => setConfirmClearAll(true)}
              >
                {t('bookmarks.clearAll')}
              </Button>
            )
          ) : (
            <span />
          )}
          <Button onClick={onClose}>{t('backup.close')}</Button>
        </div>
      </div>
    </dialog>
  )
}
