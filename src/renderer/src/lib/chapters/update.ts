/**
 * Pure helpers for single-title chapter updates on MangaDetail.
 *
 * Kept free of React and GraphQL imports so timestamp normalization, new-chapter
 * counting, and abort detection can be tested directly under Node's test runner.
 */

/**
 * Normalizes Suwayomi's `chaptersLastFetchedAt` into an epoch-millisecond
 * string suitable for `formatDateTime`.
 *
 * Unlike `lastUpdateTimestamp` and `chapter.uploadDate` (which are epoch
 * milliseconds), Suwayomi stores `MangaTable.chaptersLastFetchedAt` as
 * `Instant.now().epochSecond` (seconds). Values below 1e11 (~year 5138 in
 * seconds) are scaled by 1000; already-millisecond values pass through as-is.
 */
export function epochSecondsToMillis(raw: string | null | undefined): string | null {
  if (!raw) return null
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) return null
  return String(n < 1e11 ? Math.round(n * 1000) : Math.round(n))
}

/** Counts how many chapter IDs in `fetched` did not exist in `previousIds`. */
export function countAddedChapters(
  previousIds: ReadonlySet<number>,
  fetched: readonly { id: number }[],
): number {
  let added = 0
  for (const ch of fetched) {
    if (!previousIds.has(ch.id)) added++
  }
  return added
}

/** True when a fetch/GraphQL request was deliberately aborted via AbortController. */
export function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as { name?: unknown; cause?: unknown }
  if (e.name === 'AbortError') return true
  if (e.cause && typeof e.cause === 'object' && (e.cause as { name?: unknown }).name === 'AbortError') {
    return true
  }
  return false
}
