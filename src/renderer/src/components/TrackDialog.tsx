import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import {
  BIND_TRACK_MUTATION,
  FETCH_TRACK_MUTATION,
  MANGA_TRACK_RECORDS_QUERY,
  SEARCH_TRACKER_QUERY,
  UNBIND_TRACK_MUTATION,
  UPDATE_TRACK_MUTATION,
} from '@/lib/gql/operations/trackers'
import type {
  BindTrackMutation,
  FetchTrackMutation,
  MangaTrackRecordsQuery,
  SearchTrackerQuery,
  TrackersQuery,
  UnbindTrackMutation,
  UpdateTrackMutation,
} from '@/lib/gql/generated/graphql'
import { useTrackers } from '@/lib/queries'
import { isSafeHttpsUrl } from '@shared/trackerOAuth'
import {
  dateInputToEpochMs,
  epochMsToDateInput,
  formatChapterProgress,
  parseChapterInput,
  trackerStatusKey,
} from '@/lib/trackers/format'
import { TrackersDialog } from '@/components/TrackersDialog'
import { TrackerIcon } from '@/components/TrackerIcon'
import { Button, Chip, ErrorNote, SearchField } from '@/components/ui'
import { RefreshIcon } from '@/components/ui/Icons'
import { errorMessage } from '@/lib/format'
import { useT } from '@/lib/i18n'

type TrackerNode = TrackersQuery['trackers']['nodes'][number]
type TrackRecordNode = MangaTrackRecordsQuery['trackRecords']['nodes'][number]
type SearchHit = SearchTrackerQuery['searchTracker']['trackSearches'][number]

const FIELD =
  'w-full rounded-card bg-bg/70 px-2.5 py-1.5 text-xs text-txt outline-none ring-1 ring-inset ring-line transition focus:ring-accent/60'

/**
 * Editable card for one bound tracker record.
 *
 * All controls are driven by the server's capability flags (`statuses`,
 * `scores`, `supportsReadingDates`, `supportsPrivateTracking`,
 * `supportsTrackDeletion`), so each tracker exposes its supported fields
 * without per-service special cases.
 */
function BoundRecordCard({
  record,
  tracker,
  mangaId,
  onError,
}: {
  record: TrackRecordNode
  tracker: TrackerNode | undefined
  mangaId: number
  onError: (message: string) => void
}): React.ReactNode {
  const t = useT()
  const qc = useQueryClient()
  const [chapterDraft, setChapterDraft] = useState(String(record.lastChapterRead))
  const [confirmUnbind, setConfirmUnbind] = useState(false)
  const [deleteRemote, setDeleteRemote] = useState(false)

  useEffect(() => {
    setChapterDraft(String(record.lastChapterRead))
  }, [record.lastChapterRead])

  const invalidate = (): void => {
    void qc.invalidateQueries({ queryKey: ['trackRecords', mangaId] })
  }

  const update = useMutation({
    mutationFn: (patch: {
      status?: number
      lastChapterRead?: number
      scoreString?: string
      startDate?: string
      finishDate?: string
      private?: boolean
    }) =>
      request<UpdateTrackMutation>(UPDATE_TRACK_MUTATION, {
        recordId: record.id,
        ...patch,
      }),
    onSuccess: () => {
      onError('')
      invalidate()
    },
    onError: (err) => onError(errorMessage(err)),
  })

  const pull = useMutation({
    mutationFn: () => request<FetchTrackMutation>(FETCH_TRACK_MUTATION, { recordId: record.id }),
    onSuccess: () => {
      onError('')
      invalidate()
    },
    onError: (err) => onError(errorMessage(err)),
  })

  const unbind = useMutation({
    mutationFn: (removeRemote: boolean) =>
      request<UnbindTrackMutation>(UNBIND_TRACK_MUTATION, {
        recordId: record.id,
        deleteRemoteTrack: tracker?.supportsTrackDeletion ? removeRemote : undefined,
      }),
    onSuccess: () => {
      onError('')
      setConfirmUnbind(false)
      invalidate()
    },
    onError: (err) => onError(errorMessage(err)),
  })

  const busy = update.isPending || pull.isPending || unbind.isPending

  const commitChapter = (raw: string): void => {
    const parsed = parseChapterInput(raw)
    if (parsed === null) {
      setChapterDraft(String(record.lastChapterRead))
      return
    }
    if (parsed === record.lastChapterRead) return
    update.mutate({ lastChapterRead: parsed })
  }

  const stepChapter = (delta: number): void => {
    const next = Math.max(0, Math.floor(record.lastChapterRead) + delta)
    setChapterDraft(String(next))
    update.mutate({ lastChapterRead: next })
  }

  const scores = tracker?.scores ?? []
  const currentScore = scores.includes(record.displayScore)
    ? record.displayScore
    : (scores[0] ?? '')
  const startDate = epochMsToDateInput(record.startDate)
  const finishDate = epochMsToDateInput(record.finishDate)
  const hasSafeRemoteUrl = isSafeHttpsUrl(record.remoteUrl)

  return (
    <li className="space-y-3 rounded-card bg-bg/55 p-3.5 ring-1 ring-inset ring-line/70">
      <div className="flex items-start gap-3">
        <TrackerIcon icon={tracker?.icon} name={tracker?.name ?? `#${record.trackerId}`} />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-txt">{tracker?.name ?? `#${record.trackerId}`}</span>
            {tracker?.isTokenExpired ? (
              <Chip tone="warning">{t('trackers.expired')}</Chip>
            ) : null}
            {record.private ? <Chip>{t('tracking.privateBadge')}</Chip> : null}
          </div>
          {hasSafeRemoteUrl ? (
            <a
              href={record.remoteUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-0.5 block truncate text-xs text-txt2 hover:text-accent hover:underline"
              dir="auto"
            >
              {record.title}
            </a>
          ) : (
            <p className="mt-0.5 truncate text-xs text-txt2" dir="auto">
              {record.title}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            small
            tone="ghost"
            disabled={busy}
            title={t('tracking.pull')}
            onClick={() => pull.mutate()}
          >
            <RefreshIcon className={pull.isPending ? 'animate-spin' : ''} />
            <span className="sr-only">{t('tracking.pull')}</span>
          </Button>
          {!confirmUnbind ? (
            <Button
              small
              tone="danger"
              disabled={busy}
              onClick={() => {
                setDeleteRemote(false)
                setConfirmUnbind(true)
              }}
            >
              {t('tracking.unbind')}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <label className="space-y-1">
          <span className="block text-[11px] text-txt3">{t('tracking.status')}</span>
          <select
            value={record.status}
            disabled={busy || !tracker?.statuses.length}
            onChange={(e) => update.mutate({ status: Number(e.target.value) })}
            className={FIELD}
          >
            {(tracker?.statuses ?? []).map((st) => {
              const statusKey = trackerStatusKey(st.name)
              return (
                <option key={st.value} value={st.value} className="bg-raised text-txt">
                  {statusKey ? t(statusKey) : st.name}
                </option>
              )
            })}
          </select>
        </label>

        <div className="space-y-1">
          <span className="block text-[11px] text-txt3">
            {t('tracking.chapter')}
            {record.totalChapters > 0 ? (
              <span className="tnum ms-1 text-txt3">/ {record.totalChapters}</span>
            ) : null}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={busy || record.lastChapterRead <= 0}
              onClick={() => stepChapter(-1)}
              aria-label={t('tracking.chapterPrev')}
              className="grid h-[30px] w-7 shrink-0 place-items-center rounded-card bg-bg/70 text-xs text-txt2 ring-1 ring-inset ring-line transition hover:bg-raised2 hover:text-txt disabled:opacity-40"
            >
              −
            </button>
            <input
              type="text"
              inputMode="decimal"
              value={chapterDraft}
              disabled={busy}
              onChange={(e) => setChapterDraft(e.target.value)}
              onBlur={() => commitChapter(chapterDraft)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitChapter(chapterDraft)
                }
              }}
              aria-label={t('tracking.chapter')}
              className={`${FIELD} tnum text-center`}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => stepChapter(1)}
              aria-label={t('tracking.chapterNext')}
              className="grid h-[30px] w-7 shrink-0 place-items-center rounded-card bg-bg/70 text-xs text-txt2 ring-1 ring-inset ring-line transition hover:bg-raised2 hover:text-txt disabled:opacity-40"
            >
              +
            </button>
          </div>
        </div>

        <label className="space-y-1">
          <span className="block text-[11px] text-txt3">{t('tracking.score')}</span>
          <select
            value={currentScore}
            disabled={busy || scores.length === 0}
            onChange={(e) => update.mutate({ scoreString: e.target.value })}
            className={`${FIELD} tnum`}
          >
            {scores.map((score) => (
              <option key={score} value={score} className="bg-raised text-txt">
                {score}
              </option>
            ))}
          </select>
        </label>
      </div>

      {tracker?.supportsReadingDates ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="block text-[11px] text-txt3">{t('tracking.startDate')}</span>
            <input
              type="date"
              value={startDate}
              disabled={busy}
              onChange={(e) => update.mutate({ startDate: dateInputToEpochMs(e.target.value) })}
              className={`${FIELD} tnum`}
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[11px] text-txt3">{t('tracking.finishDate')}</span>
            <input
              type="date"
              value={finishDate}
              disabled={busy}
              onChange={(e) => update.mutate({ finishDate: dateInputToEpochMs(e.target.value) })}
              className={`${FIELD} tnum`}
            />
          </label>
        </div>
      ) : null}

      {tracker?.supportsPrivateTracking ? (
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-txt2">
          <input
            type="checkbox"
            checked={record.private}
            disabled={busy}
            onChange={(e) => update.mutate({ private: e.target.checked })}
            className="h-3.5 w-3.5 accent-accent"
          />
          <span>{t('tracking.private')}</span>
        </label>
      ) : null}

      {confirmUnbind ? (
        <div className="space-y-2 rounded-card bg-raised p-2.5 text-xs ring-1 ring-inset ring-line">
          <p className="text-txt2">
            {t('tracking.confirmUnbind', { name: tracker?.name ?? `#${record.trackerId}` })}
          </p>
          {tracker?.supportsTrackDeletion ? (
            <label className="flex cursor-pointer items-center gap-2 text-txt2">
              <input
                type="checkbox"
                checked={deleteRemote}
                disabled={unbind.isPending}
                onChange={(e) => setDeleteRemote(e.target.checked)}
                className="h-3.5 w-3.5 accent-danger"
              />
              <span>{t('tracking.deleteRemote', { name: tracker.name })}</span>
            </label>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button small onClick={() => setConfirmUnbind(false)} disabled={unbind.isPending}>
              {t('trackers.cancel')}
            </Button>
            <Button
              small
              tone="danger"
              disabled={unbind.isPending}
              onClick={() => unbind.mutate(deleteRemote)}
            >
              {unbind.isPending ? t('tracking.unbinding') : t('tracking.unbind')}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  )
}

/**
 * Manages tracking bindings for one manga: inspect/edit existing records,
 * search connected services to bind a new entry, or open Settings -> Trackers.
 */
export function TrackDialog({
  open,
  onClose,
  mangaId,
  mangaTitle,
}: {
  open: boolean
  onClose: () => void
  mangaId: number
  mangaTitle: string
}): React.ReactNode {
  const t = useT()
  const qc = useQueryClient()
  const dialog = useRef<HTMLDialogElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const trackers = useTrackers()

  const recordsQuery = useQuery({
    queryKey: ['trackRecords', mangaId],
    queryFn: () => request<MangaTrackRecordsQuery>(MANGA_TRACK_RECORDS_QUERY, { mangaId }),
    enabled: open && Number.isFinite(mangaId),
  })

  const [accountsOpen, setAccountsOpen] = useState(false)
  const [searchingTrackerId, setSearchingTrackerId] = useState<number | null>(null)
  const [searchInput, setSearchInput] = useState(mangaTitle)
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [bindPrivate, setBindPrivate] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) {
      setNotice('')
      setSearchingTrackerId(null)
      setSearchInput(mangaTitle)
      setSubmittedQuery('')
      setBindPrivate(false)
      d.showModal()
    }
    if (!open && d.open) d.close()
  }, [open, mangaTitle])

  const search = useQuery({
    queryKey: ['trackerSearch', searchingTrackerId, submittedQuery],
    queryFn: () =>
      request<SearchTrackerQuery>(SEARCH_TRACKER_QUERY, {
        trackerId: searchingTrackerId!,
        query: submittedQuery,
      }),
    enabled: open && searchingTrackerId !== null && submittedQuery.trim().length > 0,
  })

  const bind = useMutation({
    mutationFn: (vars: { trackerId: number; remoteId: string; isPrivate?: boolean }) =>
      request<BindTrackMutation>(BIND_TRACK_MUTATION, {
        mangaId,
        trackerId: vars.trackerId,
        remoteId: vars.remoteId,
        private: vars.isPrivate,
      }),
    onSuccess: () => {
      setNotice('')
      setSearchingTrackerId(null)
      setSubmittedQuery('')
      setBindPrivate(false)
      void qc.invalidateQueries({ queryKey: ['trackRecords', mangaId] })
    },
    onError: (err) => setNotice(errorMessage(err)),
  })

  const allTrackers = trackers.data ?? []
  const byId = new Map(allTrackers.map((tr) => [tr.id, tr]))
  const records = recordsQuery.data?.trackRecords.nodes ?? []
  const boundIds = new Set(records.map((r) => r.trackerId))
  const loggedIn = allTrackers.filter((tr) => tr.isLoggedIn)
  const available = loggedIn.filter((tr) => !boundIds.has(tr.id))
  const searchingTracker = searchingTrackerId !== null ? byId.get(searchingTrackerId) : undefined
  const hits: SearchHit[] = search.data?.searchTracker.trackSearches ?? []
  const noSearchHits =
    open &&
    !accountsOpen &&
    searchingTrackerId !== null &&
    Boolean(submittedQuery) &&
    !search.isFetching &&
    !search.error &&
    hits.length === 0

  // Non-English source titles often miss on services like AniList; selecting
  // the query on an empty result lets the user type an alternate title right away.
  useEffect(() => {
    if (!noSearchHits) return
    const el = searchInputRef.current
    if (!el) return
    el.focus()
    el.select()
  }, [noSearchHits, searchingTrackerId, submittedQuery])

  const openSearch = (trackerId: number): void => {
    setNotice('')
    setSearchingTrackerId(trackerId)
    setBindPrivate(false)
    setSearchInput(mangaTitle)
    setSubmittedQuery(mangaTitle.trim())
  }

  return (
    <>
      <dialog
        ref={dialog}
        onClose={onClose}
        onClick={(e) => {
          if (e.target === e.currentTarget && !bind.isPending) onClose()
        }}
        className="m-auto w-[min(38rem,calc(100%-2rem))] rounded-panel bg-raised p-0 text-txt shadow-2xl shadow-black/60 ring-1 ring-line backdrop:bg-black/60"
      >
        <div className="space-y-4 p-5 text-[13px]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-lg">{t('tracking.title')}</h2>
              <p className="mt-0.5 truncate text-xs text-txt3" dir="auto">
                {mangaTitle}
              </p>
            </div>
            <Button small tone="ghost" onClick={() => setAccountsOpen(true)}>
              {t('tracking.accounts')}
            </Button>
          </div>

          {notice ? (
            <p role="alert" className="rounded-card bg-danger/10 px-3 py-2 text-xs text-danger">
              {notice}
            </p>
          ) : null}

          <div className="max-h-[65vh] space-y-4 overflow-y-auto pe-1">
            {recordsQuery.isLoading ? (
              <p className="text-xs text-txt3">{t('tracking.loading')}</p>
            ) : recordsQuery.error ? (
              <ErrorNote>{errorMessage(recordsQuery.error)}</ErrorNote>
            ) : records.length > 0 ? (
              <ul className="space-y-3">
                {records.map((record) => (
                  <BoundRecordCard
                    key={record.id}
                    record={record}
                    tracker={byId.get(record.trackerId)}
                    mangaId={mangaId}
                    onError={setNotice}
                  />
                ))}
              </ul>
            ) : null}

            {loggedIn.length === 0 ? (
              <div className="rounded-card bg-bg/55 p-4 text-xs text-txt2 ring-1 ring-inset ring-line/70">
                <p className="leading-relaxed">{t('tracking.noAccounts')}</p>
                <Button small tone="neutral" className="mt-3" onClick={() => setAccountsOpen(true)}>
                  {t('tracking.connectAccount')}
                </Button>
              </div>
            ) : available.length > 0 ? (
              <section className="space-y-2.5 border-t border-line/70 pt-3">
                <h3 className="text-xs font-medium text-txt2">{t('tracking.addService')}</h3>
                <div className="flex flex-wrap gap-2">
                  {available.map((tr) => {
                    const active = searchingTrackerId === tr.id
                    return (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => openSearch(tr.id)}
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                          active
                            ? 'bg-accent text-accent-ink'
                            : 'bg-bg/60 text-txt2 ring-1 ring-inset ring-line hover:bg-raised2 hover:text-txt'
                        }`}
                      >
                        <TrackerIcon
                          icon={tr.icon}
                          name={tr.name}
                          className="h-4 w-4 rounded-sm text-[9px]"
                        />
                        <span>{tr.name}</span>
                      </button>
                    )
                  })}
                </div>

                {searchingTracker ? (
                  <div className="space-y-3 rounded-card bg-bg/55 p-3.5 ring-1 ring-inset ring-line/70">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        setSubmittedQuery(searchInput.trim())
                      }}
                      className="flex gap-2"
                    >
                      <SearchField
                        ref={searchInputRef}
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder={t('tracking.searchPlaceholder', {
                          name: searchingTracker.name,
                        })}
                        className="flex-1 py-1.5 text-xs"
                      />
                      <Button
                        small
                        tone="neutral"
                        type="submit"
                        disabled={search.isFetching || !searchInput.trim()}
                      >
                        {search.isFetching ? t('tracking.searching') : t('tracking.search')}
                      </Button>
                    </form>

                    {searchingTracker.supportsPrivateTracking ? (
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-txt2">
                        <input
                          type="checkbox"
                          checked={bindPrivate}
                          disabled={bind.isPending}
                          onChange={(e) => setBindPrivate(e.target.checked)}
                          className="h-3.5 w-3.5 accent-accent"
                        />
                        <span>{t('tracking.private')}</span>
                      </label>
                    ) : null}

                    {search.error ? (
                      <p role="alert" className="text-xs text-danger">
                        {errorMessage(search.error)}
                      </p>
                    ) : search.isFetching ? (
                      <p className="text-xs text-txt3">{t('tracking.searching')}</p>
                    ) : submittedQuery && hits.length === 0 ? (
                      <div className="space-y-0.5 text-xs text-txt3">
                        <p>{t('tracking.noResults')}</p>
                        <p>{t('tracking.noResultsHint')}</p>
                      </div>
                    ) : hits.length > 0 ? (
                      <ul className="max-h-60 space-y-1.5 overflow-y-auto pe-1">
                        {hits.map((hit) => {
                          const meta = [
                            hit.publishingType,
                            hit.publishingStatus,
                            hit.totalChapters > 0
                              ? t('tracking.totalChapters', { n: hit.totalChapters })
                              : null,
                            hit.startDate || null,
                          ]
                            .filter(Boolean)
                            .join(' · ')

                          return (
                            <li
                              key={hit.remoteId}
                              className="flex items-start justify-between gap-3 rounded-card bg-raised p-2.5 ring-1 ring-inset ring-line/70"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-medium text-txt" dir="auto">
                                  {hit.title}
                                </p>
                                {meta ? (
                                  <p className="tnum mt-0.5 text-[11px] text-txt3">{meta}</p>
                                ) : null}
                                {hit.summary ? (
                                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-txt3">
                                    {hit.summary}
                                  </p>
                                ) : null}
                                {isSafeHttpsUrl(hit.trackingUrl) ? (
                                  <a
                                    href={hit.trackingUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="mt-1 inline-block text-[11px] text-accent hover:underline"
                                  >
                                    {t('tracking.viewRemote')}
                                  </a>
                                ) : null}
                              </div>
                              <Button
                                small
                                tone="primary"
                                disabled={bind.isPending}
                                onClick={() =>
                                  bind.mutate({
                                    trackerId: searchingTracker.id,
                                    remoteId: hit.remoteId,
                                    isPrivate: searchingTracker.supportsPrivateTracking
                                      ? bindPrivate
                                      : undefined,
                                  })
                                }
                              >
                                {t('tracking.bind')}
                              </Button>
                            </li>
                          )
                        })}
                      </ul>
                    ) : null}
                  </div>
                ) : null}
              </section>
            ) : null}
          </div>

          <div className="flex items-center justify-between border-t border-line/70 pt-3">
            <span className="tnum text-[11px] text-txt3">
              {records.length > 0
                ? records
                    .map((r) => {
                      const name = byId.get(r.trackerId)?.name ?? `#${r.trackerId}`
                      return `${name} (${formatChapterProgress(r.lastChapterRead, r.totalChapters)})`
                    })
                    .join(' · ')
                : ''}
            </span>
            <Button disabled={bind.isPending} onClick={onClose}>
              {t('backup.close')}
            </Button>
          </div>
        </div>
      </dialog>

      <TrackersDialog open={accountsOpen} onClose={() => setAccountsOpen(false)} />
    </>
  )
}
