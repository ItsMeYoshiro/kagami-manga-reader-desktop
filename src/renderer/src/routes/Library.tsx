import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { useLibrary } from '@/lib/queries'
import { MangaGrid } from '@/components/MangaGrid'
import { formatDateTime } from '@/lib/format'
import { useLanguage } from '@/lib/i18n'
import { useLibraryUpdate } from '@/lib/library/LibraryUpdateProvider'
import { UpdateFilters } from '@/components/UpdateFilters'
import { Button, Chip, EmptyState, ErrorNote, ScreenTitle, TopBar } from '@/components/ui'
import { RefreshIcon } from '@/components/ui/Icons'
import { CATEGORIES_QUERY, CREATE_CATEGORY_MUTATION } from '@/lib/gql/operations/categories'
import { SYNC_LIBRARY_MUTATION } from '@/lib/gql/operations/backup'
import { BackupCenter } from '@/components/BackupCenter'
import { visibleCategories, type CategoryResponse } from '@/lib/categories'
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
  const [params, setParams] = useSearchParams()
  const requestedCategory = params.get('category') ?? 'all'
  const [categoryName, setCategoryName] = useState('')
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => request<CategoryResponse>(CATEGORIES_QUERY),
  })
  const options = visibleCategories(categories.data?.categories.nodes ?? [])
  const categoryId = options.some(c => String(c.id) === requestedCategory) ? requestedCategory : 'all'
  const setCategoryId = (id: string) => {
    const next = new URLSearchParams(params)
    if (id === 'all') next.delete('category'); else next.set('category', id)
    setParams(next, { replace: true })
  }
  const createCategory = useMutation({
    mutationFn: (name: string) => request(CREATE_CATEGORY_MUTATION, { name }),
    onSuccess: () => { setCategoryName(''); void qc.invalidateQueries({ queryKey: ['categories'] }) },
  })
  const sync = useMutation({
    mutationFn: () => request<{ startSync: { result: string } }>(SYNC_LIBRARY_MUTATION),
  })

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
  // The checked-in generated operation types predate the category selection;
  // the backend schema exposes manga.categories and the operation fetches it.
  const filteredItems = categoryId === 'all' ? items : items.filter((item) =>
    ((item as typeof item & { categories?: { nodes: { id: number }[] } }).categories?.nodes ?? [])
      .some((cat) => String(cat.id) === categoryId),
  )
  const unread = items.reduce((sum, m) => sum + m.unreadCount, 0)
  const pct = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <div className="flex h-full flex-col">
      <TopBar>
        <ScreenTitle>{t('library.title')}</ScreenTitle>
        {items.length > 0 ? (
          <span className="tnum text-[13px] text-txt3">{tp('library.count', items.length)}</span>
        ) : null}
        {unread > 0 ? <Chip tone="accent">{tp('library.unread', unread)}</Chip> : null}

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

      <div className="flex flex-wrap items-center gap-2 border-b border-line/40 px-6 py-2 text-xs text-txt2">
        <label htmlFor="category-filter">{t('categories.title')}</label>
        <select id="category-filter" className="rounded-lg border border-line bg-raised px-2 py-1.5" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
          <option value="all">{t('categories.all')}</option>
          {options.map((cat) => (
            <option key={cat.id} value={cat.id}>{cat.name}</option>
          ))}
        </select>
        <form className="flex gap-1" onSubmit={(event) => { event.preventDefault(); if (categoryName.trim()) createCategory.mutate(categoryName.trim()) }}>
          <input aria-label={t('categories.newName')} placeholder={t('categories.newName')} className="w-28 rounded-lg border border-line bg-raised px-2 py-1" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} maxLength={50} />
          <button type="submit" disabled={createCategory.isPending || !categoryName.trim()} className="rounded-lg border border-line px-2 py-1 disabled:opacity-40">{t('categories.add')}</button>
        </form>
        <div className="flex-1" />
        <button type="button" disabled={sync.isPending} onClick={() => sync.mutate()} className="rounded-lg border border-line px-2 py-1.5 hover:text-accent">{t('backup.sync')}</button>
        {sync.isSuccess ? <span>{sync.data.startSync.result === 'SUCCESS' ? t('backup.syncStarted') : t('backup.syncDisabled')}</span> : null}
        {sync.error || createCategory.error ? <span role="alert" className="text-danger">{String(sync.error || createCategory.error)}</span> : null}
      </div>

      <BackupCenter />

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
        ) : (
          <MangaGrid items={filteredItems} />
        )}
      </div>
    </div>
  )
}
