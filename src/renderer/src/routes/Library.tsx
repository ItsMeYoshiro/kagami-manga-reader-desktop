import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { useCategories, useLibrary } from '@/lib/queries'
import {
  countTitlesByCategory,
  groupLibraryByCategory,
  summarizeShelf,
} from '@/lib/library/shelves'
import { MangaGrid } from '@/components/MangaGrid'
import { CategoryRow } from '@/components/CategoryRow'
import { CategoryManagerDialog } from '@/components/CategoryManagerDialog'
import { formatDateTime } from '@/lib/format'
import { useLanguage } from '@/lib/i18n'
import { useLibraryUpdate } from '@/lib/library/LibraryUpdateProvider'
import { UpdateFilters } from '@/components/UpdateFilters'
import { Button, Chip, EmptyState, ErrorNote, FilterChip, ScreenTitle, TopBar } from '@/components/ui'
import { RefreshIcon } from '@/components/ui/Icons'
import {
  STOP_UPDATE_MUTATION,
  UPDATE_LIBRARY_MUTATION,
} from '@/lib/gql/operations/libraryUpdate'
import type { UpdateLibraryMutation } from '@/lib/gql/generated/graphql'

export function Library(): React.ReactNode {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { t, tp } = useLanguage()
  const { running, done, total, skipped, lastUpdate, connected } = useLibraryUpdate()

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

  // The chosen category and view live in the URL: opening a title and coming
  // back returns to the same shelf instead of to everything.
  const categories = useCategories().data ?? []
  const [params, setParams] = useSearchParams()
  const stacked = categories.length > 0 && params.get('view') === 'folders'
  const categoryParam = Number(params.get('category'))
  // A category deleted elsewhere (or restored away) falls back to all titles.
  const category = !stacked && categories.some((c) => c.id === categoryParam) ? categoryParam : null
  const shown =
    category === null ? items : items.filter((m) => m.categories.nodes.some((c) => c.id === category))
  const pick = (id: number | null): void => {
    setParams(id === null ? {} : { category: String(id) }, { replace: true })
  }
  const setStacked = (on: boolean): void => {
    setParams(on ? { view: 'folders' } : {}, { replace: true })
  }

  const countsByCategory = useMemo(() => countTitlesByCategory(items), [items])
  const grouped = useMemo(
    () => (stacked ? groupLibraryByCategory(items, categories) : null),
    [stacked, items, categories],
  )
  const stats = useMemo(() => summarizeShelf(shown), [shown])
  const pct = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <div className="flex h-full flex-col">
      <TopBar>
        <ScreenTitle>{t('library.title')}</ScreenTitle>
        {items.length > 0 ? (
          <span className="tnum text-[13px] text-txt3">
            {tp('library.count', stats.titles)}
            {stats.chapters > 0 ? ` · ${tp('manga.chapters', stats.chapters)}` : ''}
          </span>
        ) : null}
        {stats.unread > 0 ? <Chip tone="accent">{tp('library.unread', stats.unread)}</Chip> : null}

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

      {categories.length > 0 && items.length > 0 ? (
        <div className="flex shrink-0 items-center gap-2 bg-surface px-6 pb-3">
          <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
            <FilterChip active={!stacked && category === null} onClick={() => pick(null)}>
              {t('categories.all')} <span className="tnum opacity-75">({items.length})</span>
            </FilterChip>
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

          <div className="flex shrink-0 items-center gap-1">
            <FilterChip active={!stacked} onClick={() => setStacked(false)}>
              {t('categories.view.grid')}
            </FilterChip>
            <FilterChip active={stacked} onClick={() => setStacked(true)}>
              {t('categories.view.folders')}
            </FilterChip>
            <Button
              tone="ghost"
              small
              className="ms-1"
              onClick={() => setManagingCategories(true)}
            >
              {t('categories.manage')}
            </Button>
          </div>
        </div>
      ) : null}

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
        ) : stacked && grouped ? (
          <div>
            {grouped.shelves.map((shelf) => (
              <CategoryRow
                key={shelf.id}
                name={shelf.name}
                items={shelf.items}
                summary={shelf.summary}
                onOpen={() => pick(shelf.id)}
              />
            ))}
            {grouped.uncategorized.items.length > 0 ? (
              <CategoryRow
                name={t('categories.uncategorized')}
                items={grouped.uncategorized.items}
                summary={grouped.uncategorized.summary}
              />
            ) : null}
          </div>
        ) : shown.length === 0 ? (
          <EmptyState title={t('categories.empty.title')} body={t('categories.empty.body')} />
        ) : (
          <MangaGrid items={shown} />
        )}
      </div>

      <CategoryManagerDialog
        open={managingCategories}
        onClose={() => setManagingCategories(false)}
        counts={countsByCategory}
      />
    </div>
  )
}
