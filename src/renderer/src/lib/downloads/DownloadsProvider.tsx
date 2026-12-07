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
import { applyDownloadUpdates } from '@/lib/downloads/batch'
import {
  DOWNLOAD_STATUS_QUERY,
  DOWNLOAD_STATUS_SUBSCRIPTION,
} from '@/lib/gql/operations/downloads'
import type {
  DownloadStatusChangedSubscription,
  DownloadStatusQuery,
} from '@/lib/gql/generated/graphql'

/** Cap on deltas per message. Above it the server omits them and says so. */
const MAX_UPDATES = 60

type Queue = NonNullable<DownloadStatusQuery['downloadStatus']>['queue']
export type QueueItem = Queue[number]

interface Downloads {
  queue: QueueItem[]
  /** Indexed by chapter id, for O(1) lookups from the lists. */
  byChapter: Map<number, QueueItem>
  downloaderRunning: boolean
  connected: boolean
  /** Pulls the server's authoritative queue snapshot to reconcile local state. */
  refresh: () => Promise<QueueItem[]>
}

const Ctx = createContext<Downloads>({
  queue: [],
  byChapter: new Map(),
  downloaderRunning: false,
  connected: false,
  refresh: async () => [],
})

export function useDownloads(): Downloads {
  return useContext(Ctx)
}

export function DownloadsProvider({ children }: { children: ReactNode }): ReactNode {
  const qc = useQueryClient()
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [downloaderRunning, setDownloaderRunning] = useState(false)
  const [connected, setConnected] = useState(false)

  // The first message after (re)connecting carries the whole queue in
  // `initial`; the rest carry only deltas. Without this marker, applying deltas
  // on top of stale state would let the queue drift away from reality.
  const hasSnapshot = useRef(false)
  const queueRef = useRef<QueueItem[]>([])

  const applyQueue = useCallback((next: QueueItem[]) => {
    queueRef.current = next
    setQueue(next)
  }, [])

  const refresh = useCallback(async (): Promise<QueueItem[]> => {
    const r = await request<DownloadStatusQuery>(DOWNLOAD_STATUS_QUERY)
    const next = r.downloadStatus?.queue ?? []
    applyQueue(next)
    setDownloaderRunning(r.downloadStatus?.state === 'STARTED')
    return next
  }, [applyQueue])

  useEffect(() => {
    const unsubscribe = subscribe<DownloadStatusChangedSubscription>(
      DOWNLOAD_STATUS_SUBSCRIPTION,
      { maxUpdates: MAX_UPDATES },
      {
        onReset: () => {
          hasSnapshot.current = false
          setConnected(false)
        },
        onData: (data) => {
          const d = data.downloadStatusChanged
          if (!d) return
          setConnected(true)
          setDownloaderRunning(d.state === 'STARTED')

          // The server dropped events: the deltas are not enough to rebuild the
          // queue, so read all of it again.
          if (d.omittedUpdates) {
            void refresh()
            return
          }

          if (!hasSnapshot.current) {
            hasSnapshot.current = true
            applyQueue(d.initial ?? [])
            return
          }

          if (d.updates.length === 0) return

          const { queue: nextQueue, needsRefresh } = applyDownloadUpdates(
            queueRef.current,
            d.updates,
          )
          applyQueue(nextQueue)
          if (needsRefresh) void refresh()

          // A finished chapter now exists on disk: the screens that show
          // `isDownloaded` need to know.
          if (d.updates.some((u) => u.type === 'FINISHED')) {
            void qc.invalidateQueries({ queryKey: ['manga'] })
            void qc.invalidateQueries({ queryKey: ['library'] })
          }
        },
      },
    )

    return unsubscribe
  }, [qc, refresh, applyQueue])

  const value = useMemo<Downloads>(
    () => ({
      queue,
      byChapter: new Map(queue.map((i) => [i.chapter.id, i])),
      downloaderRunning,
      connected,
      refresh,
    }),
    [queue, downloaderRunning, connected, refresh],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
