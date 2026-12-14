import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { subscribe } from '@/lib/gql/subscription'
import { getPreferences } from '@/lib/preferences'
import { summarizeNewUpdates, type UpdateBatchSummary } from '@/lib/updates/feed'
import {
  LIBRARY_UPDATE_STATUS_QUERY,
  LIBRARY_UPDATE_SUBSCRIPTION,
} from '@/lib/gql/operations/libraryUpdate'
import { UPDATES_CHAPTERS_QUERY } from '@/lib/gql/operations/updates'
import type {
  LibraryUpdateStatusChangedSubscription,
  LibraryUpdateStatusQuery,
  UpdatesChaptersQuery,
} from '@/lib/gql/generated/graphql'

const MAX_UPDATES = 60
/**
 * Margin before the observed run start to absorb clock/subscription lag and
 * cover attaching to an update that was already running at mount.
 */
const RUN_START_BUFFER_MS = 30_000
const NOTICE_FETCH_LIMIT = 100

function runWindowStart(nowMs = Date.now()): number {
  return nowMs - RUN_START_BUFFER_MS
}

interface UpdateState {
  running: boolean
  done: number
  total: number
  skipped: number
  /** Epoch milliseconds as a string. Null when it has never updated. */
  lastUpdate: string | null
  connected: boolean
  /** Summary of new chapters discovered by the most recent finished update. */
  notice: UpdateBatchSummary | null
  dismissNotice: () => void
}

const IDLE: UpdateState = {
  running: false,
  done: 0,
  total: 0,
  skipped: 0,
  lastUpdate: null,
  connected: false,
  notice: null,
  dismissNotice: () => {},
}

const Ctx = createContext<UpdateState>(IDLE)

export function useLibraryUpdate(): UpdateState {
  return useContext(Ctx)
}

export function LibraryUpdateProvider({ children }: { children: ReactNode }): ReactNode {
  const qc = useQueryClient()
  const [state, setState] = useState<Omit<UpdateState, 'dismissNotice'>>({
    running: false,
    done: 0,
    total: 0,
    skipped: 0,
    lastUpdate: null,
    connected: false,
    notice: null,
  })

  // Used to spot the "was running -> finished" transition, which is the moment
  // new chapters exist and the screens need to reload.
  const wasRunning = useRef(false)
  const runStartedAt = useRef<number | null>(null)
  const lastNotifiedFingerprint = useRef<string | null>(null)

  const dismissNotice = useCallback(() => {
    setState((s) => (s.notice === null ? s : { ...s, notice: null }))
  }, [])

  useEffect(() => {
    let alive = true

    const loadTimestamp = async (): Promise<void> => {
      const r = await request<LibraryUpdateStatusQuery>(LIBRARY_UPDATE_STATUS_QUERY)
      if (!alive) return
      const jobs = r.libraryUpdateStatus?.jobsInfo
      const isRunning = jobs?.isRunning ?? false
      if (isRunning && !wasRunning.current) {
        wasRunning.current = true
        runStartedAt.current = runWindowStart()
      }
      setState((s) => ({
        ...s,
        lastUpdate: r.lastUpdateTimestamp?.timestamp ?? null,
        running: isRunning,
        done: jobs?.finishedJobs ?? 0,
        total: jobs?.totalJobs ?? 0,
        skipped: jobs?.skippedMangasCount ?? 0,
      }))
    }

    const inspectNewChapters = async (sinceMs: number): Promise<void> => {
      if (!getPreferences().notifyOnUpdates) return
      try {
        const res = await request<UpdatesChaptersQuery>(UPDATES_CHAPTERS_QUERY, {
          first: NOTICE_FETCH_LIMIT,
          offset: 0,
        })
        if (!alive || !getPreferences().notifyOnUpdates) return
        const summary = summarizeNewUpdates(res.chapters.nodes, sinceMs, {
          hasNextPage: res.chapters.pageInfo.hasNextPage,
        })
        if (!summary || summary.fingerprint === lastNotifiedFingerprint.current) return
        lastNotifiedFingerprint.current = summary.fingerprint
        setState((s) => ({ ...s, notice: summary }))
      } catch {
        // Notifications are best-effort: a transient read error must not disrupt
        // the library or updates screens.
      }
    }

    void loadTimestamp()

    const unsubscribe = subscribe<LibraryUpdateStatusChangedSubscription>(
      LIBRARY_UPDATE_SUBSCRIPTION,
      { maxUpdates: MAX_UPDATES },
      {
        onReset: () => setState((s) => ({ ...s, connected: false })),
        onData: (data) => {
          const d = data.libraryUpdateStatusChanged
          if (!d) return
          const jobs = d.jobsInfo
          const running = jobs?.isRunning ?? false

          if (!wasRunning.current && running) {
            runStartedAt.current = runWindowStart()
          }

          setState((s) => ({
            ...s,
            connected: true,
            running,
            done: jobs?.finishedJobs ?? 0,
            total: jobs?.totalJobs ?? 0,
            skipped: jobs?.skippedMangasCount ?? 0,
          }))

          if (wasRunning.current && !running) {
            // Finished: new chapters may have arrived, and the "last updated"
            // timestamp only exists on the query.
            const sinceMs = runStartedAt.current ?? runWindowStart()
            runStartedAt.current = null
            void qc.invalidateQueries({ queryKey: ['library'] })
            void qc.invalidateQueries({ queryKey: ['updates'] })
            void qc.invalidateQueries({ queryKey: ['manga'] })
            void loadTimestamp()
            void inspectNewChapters(sinceMs)
          }
          wasRunning.current = running
        },
      },
    )

    return () => {
      alive = false
      unsubscribe()
    }
  }, [qc])

  const value = useMemo<UpdateState>(
    () => ({ ...state, dismissNotice }),
    [state, dismissNotice],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
