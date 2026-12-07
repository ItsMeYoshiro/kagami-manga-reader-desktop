import { getClient, request } from '@/lib/gql/client'
import {
  DEQUEUE_DOWNLOADS_MUTATION,
  ENQUEUE_DOWNLOADS_MUTATION,
} from '@/lib/gql/operations/downloads'
import type { QueueItem } from './DownloadsProvider'

/**
 * Suwayomi batches subscription ticks on a 1s sample timer. A dequeue that does
 * not emit DEQUEUED within this window has either been overwritten by an
 * in-flight PROGRESS tick or targeted a chapter already absent from the queue,
 * in which case the server would otherwise hold the HTTP response open for 30s.
 */
const DEQUEUE_TIMEOUT_MS = 1800

/**
 * Removes chapters from the download queue and reconciles against the server's
 * authoritative queue snapshot.
 */
export async function cancelDownloads(
  ids: number[],
  refresh: () => Promise<QueueItem[]>,
): Promise<void> {
  if (ids.length === 0) return

  let failure: unknown = null
  try {
    await getClient().request({
      document: DEQUEUE_DOWNLOADS_MUTATION,
      variables: { ids },
      signal: AbortSignal.timeout(DEQUEUE_TIMEOUT_MS),
    })
  } catch (err) {
    failure = err
  }

  const queue = await refresh()
  if (failure) {
    const stillQueued = new Set(queue.map((item) => item.chapter.id))
    if (ids.some((id) => stillQueued.has(id))) throw failure
  }
}

/**
 * Manually retries failed downloads.
 *
 * Suwayomi resets an ERROR entry back to Queued when passed to
 * enqueueChapterDownloads again, keeping its place in the queue without going
 * through dequeueChapterDownloads.
 */
export async function retryDownloads(
  ids: number[],
  refresh: () => Promise<QueueItem[]>,
): Promise<void> {
  if (ids.length === 0) return
  await request(ENQUEUE_DOWNLOADS_MUTATION, { ids })
  await refresh()
}
