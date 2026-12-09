import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { useCategories, useLibrary } from '@/lib/queries'
import { activeFilterCount, queryLibrary } from '@/lib/library/controls'
import { resetLibraryFilters, useLibraryView } from '@/lib/library/viewStore'
import {
  countTitlesByCategory,
  groupLibraryByCategory,
  summarizeShelf,
} from '@/lib/library/shelves'
import { MangaGrid } from '@/components/MangaGrid'
import { CategoryRow } from '@/components/CategoryRow'
import { CategoryManagerDialog } from '@/components/CategoryManagerDialog'
import { BookmarksDialog } from '@/components/BookmarksDialog'
import { LibrarySettingsMenu } from '@/components/LibrarySettingsMenu'
import { formatDateTime } from '@/lib/format'
import { useLanguage } from '@/lib/i18n'
import { useLibraryUpdate } from '@/lib/library/LibraryUpdateProvider'
import { useMissingSources } from '@/lib/backup/useMissingSources'
import { UpdateFilters } from '@/components/UpdateFilters'
import { MissingSourcesBanner } from '@/components/MissingSourcesBanner'
import {
  Button,
  Chip,
  EmptyState,
  ErrorNote,
  FilterChip,
  ScreenTitle,
  SearchField,
  TopBar,
} from '@/components/ui'
import { BookmarkIcon, CloseIcon, RefreshIcon, SearchIcon } from '@/components/ui/Icons'
import {
  STOP_UPDATE_MUTATION,
  UPDATE_LIBRARY_MUTATION,
} from '@/lib/gql/operations/libraryUpdate'
import type { UpdateLibraryMutation } from '@/lib/gql/generated/graphql'

export function Library(): React.ReactNode {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { t, tp, language } = useLanguage()
  const { filters, sort, display } = useLibraryView()
  const { running, done, total, skipped, lastUpdate, connected } = useLibraryUpdate()
  const { namesById: missingSourceNames } = useMissingSources()

  const { data, isLoading, error } = useLibrary()

  const update = useMutation({
    mutationFn: () => request<UpdateLibraryMutation>(UPDATE_LIBRARY_MUTATION),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['library'] }),
  })

  // Zero jobs means the filters discarded everything. Without saying so, the
  // button just looks broken.
  //
  // The server enqueues asynchronously: the mutation reports totalJobs=0 even
  // when the update will run, so trusting it produced a false warning. We read
  // the real state (from the subscription) a moment after triggering instead.
  const [nothingUpdated, setNothingUpdated] = useState(false)
  const [managingCategories, setManagingCategories] = useState(false)
  const [bookmarksOpen, setBookmarksOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const searchWrap = useRef<HTMLDivElement>(null)
  const latest = useRef({ running, total, skipped })
  useEffect(() => {
    latest.current = { running, total, skipped }
  }, [running, total, skipped])

  const trigger = (): void => {
    setNothingUpdated(false)
    update.mutate(undefined, {
      onSuccess: () => {
        setTimeout(() => {
          const s = latest.current
          setNothingUpdated(!s.running && s.total === 0 && s.skipped > 0)
        }, 2000)
      },
    })
  }

  // Touching the filters invalidates the warning: it speaks about the previous run.
  const skippedAtTrigger = skipped
  const stop = useMutation({ mutationFn: () => request(STOP_UPDATE_MUTATION) })

  const items = data?.mangas.nodes ?? []
  const totalBookmarks = useMemo(
    () => items.reduce((sum, m) => sum + (m.bookmarkCount ?? 0), 0),
    [items],
  )

  // The chosen category, view, and search query live in the URL: opening a
  // title and coming back returns to the same shelf and search results.
  const categories = useCategories().data ?? []
  const [params, setParams] = useSearchParams()
  const search = params.get('q') ?? ''
  const setSearch = (next: string): void => {
    setParams(
      (prev) => {
        const updated = new URLSearchParams(prev)
        if (next) updated.set('q', next)
        else updated.delete('q')
        return updated
      },
      { replace: true },
    )
  }
  const deferredSearch = useDeferredValue(search)
  const stacked = categories.length > 0 && params.get('view') === 'folders'
  const categoryParam = Number(params.get('category'))
  // A category deleted elsewhere (or restored away) falls back to all titles.
  const category = !stacked && categories.some((c) => c.id === categoryParam) ? categoryParam : null
  const inCategory = useMemo(
    () =>
      category === null
        ? items
        : items.filter((m) => m.categories.nodes.some((c) => c.id === category)),
    [items, category],
  )
  const shown = useMemo(
    () => queryLibrary(inCategory, { query: deferredSearch, filters, sort, locale: language }),
    [inCategory, deferredSearch, filters, sort, language],
  )
  const hasSearchOrFilter = deferredSearch.trim() !== '' || activeFilterCount(filters) > 0
  const pick = (id: number | null): void => {
    setParams(
      (prev) => {
        const updated = new URLSearchParams(prev)
        updated.delete('view')
        if (id === null) updated.delete('category')
        else updated.set('category', String(id))
        return updated
      },
      { replace: true },
    )
  }
  const setStacked = (on: boolean): void => {
    setParams(
      (prev) => {
        const updated = new URLSearchParams(prev)
        updated.delete('category')
        if (on) updated.set('view', 'folders')
        else updated.delete('view')
        return updated
      },
      { replace: true },
    )
  }

  const countsByCategory = useMemo(() => countTitlesByCategory(items), [items])
  const grouped = useMemo(
    () =>
      stacked
        ? groupLibraryByCategory(shown, categories, { hideEmpty: hasSearchOrFilter })
        : null,
    [stacked, shown, categories, hasSearchOrFilter],
  )
  const stats = useMemo(() => summarizeShelf(shown), [shown])
  const headerCounts = [
    display.showTitleCount ? tp('library.count', stats.titles) : null,
    display.showChapterCount && stats.chapters > 0 ? tp('manga.chapters', stats.chapters) : null,
  ].filter(Boolean)
  const pct = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <div className="flex h-full flex-col">
      <TopBar>
        <ScreenTitle>{t('library.title')}</ScreenTitle>
        {items.length > 0 && headerCounts.length > 0 ? (
          <span className="tnum text-[13px] text-txt3">{headerCounts.join(' · ')}</span>
        ) : null}
        {display.showUnreadCount && stats.unread > 0 ? (
          <Chip tone="accent">{tp('library.unread', stats.unread)}</Chip>
        ) : null}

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
              onClick={trigger}
              disabled={update.isPending || items.length === 0}
            >
              <RefreshIcon />
              {update.isPending ? t('library.starting') : t('library.update')}
            </Button>
          </>
        )}
      </TopBar>

      {items.length > 0 ? (
        <div className="flex shrink-0 items-center gap-2 bg-surface px-6 pb-3">
          {categories.length > 0 ? (
            <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
              <FilterChip active={!stacked && category === null} onClick={() => pick(null)}>
                {t('categories.all')} <span className="tnum opacity-75">({items.length})</span>
              </FilterChip>
              {/* Separate Kagami's unfiltered view from user categories: a Mihon
                  backup may carry a custom category also named "All". */}
              <span className="h-4 w-px shrink-0 bg-line" aria-hidden="true" />
              {categories.map((c) => (
                <FilterChip
                  key={c.id}
                  active={!stacked && category === c.id}
                  onClick={() => pick(c.id)}
                >
                  {c.name}{' '}
                  <span className="tnum opacity-75">({countsByCategory.get(c.id) ?? 0})</span>
                </FilterChip>
              ))}
            </div>
          ) : (
            <div className="flex-1" />
          )}

          <div className="flex shrink-0 items-center gap-2">
            {/* Narrow-screen (< 1024px) floating search popover so category chips stay visible. */}
            <div className="relative lg:hidden">
              <button
                type="button"
                aria-label={t('library.search.placeholder')}
                title={t('library.search.placeholder')}
                aria-haspopup="dialog"
                aria-expanded={searchOpen}
                onClick={() => {
                  setSearchOpen((v) => {
                    const next = !v
                    if (next) {
                      requestAnimationFrame(() =>
                        searchWrap.current?.querySelector('input')?.focus(),
                      )
                    }
                    return next
                  })
                }}
                className={`relative inline-grid h-8 w-8 shrink-0 place-items-center rounded-full transition ${
                  searchOpen || search
                    ? 'bg-raised2 text-txt ring-1 ring-inset ring-accent/50'
                    : 'text-txt2 ring-1 ring-inset ring-line hover:bg-raised2 hover:text-txt'
                }`}
              >
                <SearchIcon className="h-[17px] w-[17px]" />
                {search && !searchOpen ? (
                  <span
                    aria-hidden="true"
                    className="absolute -end-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-surface"
                  />
                ) : null}
              </button>

              {searchOpen ? (
                <>
                  <button
                    type="button"
                    aria-label={t('filters.close')}
                    onClick={() => setSearchOpen(false)}
                    className="fixed inset-0 z-40 cursor-default"
                  />
                  <div
                    ref={searchWrap}
                    role="dialog"
                    aria-label={t('library.search.placeholder')}
                    className="absolute end-0 top-full z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-panel bg-raised p-2 shadow-2xl shadow-black/60 ring-1 ring-line"
                  >
                    <div className="relative">
                      <SearchField
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.stopPropagation()
                            if (search) setSearch('')
                            else setSearchOpen(false)
                          }
                        }}
                        placeholder={t('library.search.placeholder')}
                        aria-label={t('library.search.placeholder')}
                        className="w-full py-1.5 pe-8 text-xs"
                      />
                      {search ? (
                        <button
                          type="button"
                          aria-label={t('library.search.clear')}
                          onClick={() => setSearch('')}
                          className="absolute inset-y-0 end-1.5 my-auto grid h-6 w-6 place-items-center rounded-full text-txt3 transition hover:bg-raised2 hover:text-txt"
                        >
                          <CloseIcon className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            {/* Wide-screen (>= 1024px) always-visible inline search field. */}
            <div className="relative hidden w-48 lg:block">
              <SearchField
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && search) {
                    e.stopPropagation()
                    setSearch('')
                  }
                }}
                placeholder={t('library.search.placeholder')}
                aria-label={t('library.search.placeholder')}
                className="w-full py-1.5 pe-8 text-xs"
              />
              {search ? (
                <button
                  type="button"
                  aria-label={t('library.search.clear')}
                  onClick={() => setSearch('')}
                  className="absolute inset-y-0 end-1.5 my-auto grid h-6 w-6 place-items-center rounded-full text-txt3 transition hover:bg-raised2 hover:text-txt"
                >
                  <CloseIcon className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setBookmarksOpen(true)}
              title={t('bookmarks.title')}
              aria-label={t('bookmarks.title')}
              className={`relative inline-grid h-8 w-8 shrink-0 place-items-center rounded-full transition ${
                bookmarksOpen || totalBookmarks > 0
                  ? 'text-txt ring-1 ring-inset ring-line hover:bg-raised2'
                  : 'text-txt2 ring-1 ring-inset ring-line hover:bg-raised2 hover:text-txt'
              }`}
            >
              <BookmarkIcon filled={totalBookmarks > 0} className="h-[17px] w-[17px]" />
              {totalBookmarks > 0 ? (
                <span className="tnum absolute -end-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] leading-none font-semibold text-accent-ink">
                  {totalBookmarks > 99 ? '99+' : totalBookmarks}
                </span>
              ) : null}
            </button>
            <LibrarySettingsMenu
              filters={filters}
              sort={sort}
              display={display}
              hasCategories={categories.length > 0}
              stacked={stacked}
              onStackedChange={setStacked}
              onManageCategories={() => setManagingCategories(true)}
              onOpenBookmarks={() => setBookmarksOpen(true)}
            />
          </div>
        </div>
      ) : null}

      <MissingSourcesBanner />

      {nothingUpdated ? (
        <p className="shrink-0 bg-warn/10 px-6 py-2.5 text-xs text-warn">
          {skippedAtTrigger > 0
            ? tp('library.nothingUpdated.excluded', skippedAtTrigger)
            : t('library.nothingUpdated.none')}
        </p>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {isLoading ? (
          <p className="p-6 text-[13px] text-txt3">{t('library.loading')}</p>
        ) : error ? (
          <ErrorNote>{(error as Error).message}</ErrorNote>
        ) : items.length === 0 ? (
          <EmptyState
            title={t('library.empty.title')}
            body={t('library.empty.body')}
            action={
              <Button tone="primary" onClick={() => navigate('/browse')}>
                {t('library.empty.action')}
              </Button>
            }
          />
        ) : shown.length === 0 ? (
          hasSearchOrFilter ? (
            <EmptyState
              title={t('library.search.emptyTitle')}
              body={t('library.search.emptyBody')}
              action={
                <Button
                  tone="neutral"
                  onClick={() => {
                    setSearch('')
                    resetLibraryFilters()
                  }}
                >
                  {t('library.filter.clearAll')}
                </Button>
              }
            />
          ) : (
            <EmptyState title={t('categories.empty.title')} body={t('categories.empty.body')} />
          )
        ) : stacked && grouped ? (
          <div>
            {grouped.shelves.map((shelf) => (
              <CategoryRow
                key={shelf.id}
                name={shelf.name}
                items={shelf.items}
                summary={shelf.summary}
                display={display}
                sourceNames={missingSourceNames}
                onOpen={() => pick(shelf.id)}
              />
            ))}
            {grouped.uncategorized.items.length > 0 ? (
              <CategoryRow
                name={t('categories.uncategorized')}
                items={grouped.uncategorized.items}
                summary={grouped.uncategorized.summary}
                display={display}
                sourceNames={missingSourceNames}
              />
            ) : null}
          </div>
        ) : (
          <MangaGrid items={shown} display={display} sourceNames={missingSourceNames} />
        )}
      </div>

      <CategoryManagerDialog
        open={managingCategories}
        onClose={() => setManagingCategories(false)}
        counts={countsByCategory}
      />
      <BookmarksDialog open={bookmarksOpen} onClose={() => setBookmarksOpen(false)} />
    </div>
  )
}
