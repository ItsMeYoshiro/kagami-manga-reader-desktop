/**
 * Pure helpers for bulk chapter download actions and manual retry.
 *
 * Kept free of React and GraphQL imports so the selection and filtering rules
 * can be exercised directly under Node's test runner.
 */

export interface DownloadableChapter {
  id: number
  isRead: boolean
  isDownloaded: boolean
}

export interface ChapterFilters {
  downloadedOnly: boolean
}

export type BulkDownloadScope = 'unread' | 'all'

export interface SelectionPartition {
  toDownload: number[]
  toCancel: number[]
  toDelete: number[]
  toMarkRead: number[]
  toMarkUnread: number[]
}

export interface PreviousReadToggle {
  /** Target `isRead` value to apply to every ID in `ids`. */
  isRead: boolean
  ids: number[]
}

/** Filters chapters for display while preserving their current sort order. */
export function filterChapters<T extends { isDownloaded: boolean }>(
  chapters: readonly T[],
  filters: ChapterFilters,
): T[] {
  if (!filters.downloadedOnly) return [...chapters]
  return chapters.filter((c) => c.isDownloaded)
}

/**
 * Picks chapters eligible to enqueue, preserving the order the chapter list is
 * already sorted in. Already downloaded and already queued chapters are
 * skipped so bulk actions never send redundant work to the server.
 */
export function chaptersToDownload(
  chapters: readonly DownloadableChapter[],
  queuedIds: ReadonlySet<number>,
  scope: BulkDownloadScope,
): number[] {
  const out: number[] = []
  for (const c of chapters) {
    if (c.isDownloaded || queuedIds.has(c.id)) continue
    if (scope === 'unread' && c.isRead) continue
    out.push(c.id)
  }
  return out
}

/** Downloaded chapters in list order, for bulk deletion. */
export function downloadedChapterIds(chapters: readonly DownloadableChapter[]): number[] {
  return chapters.filter((c) => c.isDownloaded).map((c) => c.id)
}

/** Queued chapters belonging to this chapter list, in list order. */
export function queuedChapterIds(
  chapters: readonly { id: number }[],
  queuedIds: ReadonlySet<number>,
): number[] {
  return chapters.filter((c) => queuedIds.has(c.id)).map((c) => c.id)
}

/**
 * Splits a multi-selection into the actions that actually apply to each
 * chapter, preserving the chapter list's order.
 */
export function partitionSelection(
  chapters: readonly DownloadableChapter[],
  selectedIds: ReadonlySet<number>,
  queuedIds: ReadonlySet<number>,
): SelectionPartition {
  const toDownload: number[] = []
  const toCancel: number[] = []
  const toDelete: number[] = []
  const toMarkRead: number[] = []
  const toMarkUnread: number[] = []

  for (const c of chapters) {
    if (!selectedIds.has(c.id)) continue
    if (queuedIds.has(c.id)) toCancel.push(c.id)
    else if (c.isDownloaded) toDelete.push(c.id)
    else toDownload.push(c.id)

    if (c.isRead) toMarkUnread.push(c.id)
    else toMarkRead.push(c.id)
  }

  return { toDownload, toCancel, toDelete, toMarkRead, toMarkUnread }
}

/**
 * Computes the chapters affected by "mark this and previous as read / unread"
 * when exactly one chapter is selected.
 *
 * Follows `sourceOrder` rather than the list's current sort direction so an
 * ascending or name-sorted view never marks newer chapters read (and never
 * pushes future progress to trackers). Collects the selected chapter and every
 * earlier chapter (`sourceOrder <= pivot.sourceOrder`) whose read state differs
 * from the target, skipping rows already in that state. Returns `null` when
 * zero or multiple chapters are selected, or when no earlier chapter would
 * change.
 */
export function chaptersPreviousToToggleRead(
  chapters: readonly { id: number; isRead: boolean; sourceOrder: number }[],
  selectedIds: ReadonlySet<number>,
): PreviousReadToggle | null {
  if (selectedIds.size !== 1) return null
  const [pivotId] = selectedIds
  const pivot = chapters.find((c) => c.id === pivotId)
  if (!pivot) return null

  const targetRead = !pivot.isRead
  const ids: number[] = []

  for (const ch of chapters) {
    if (ch.sourceOrder <= pivot.sourceOrder && ch.isRead !== targetRead) {
      ids.push(ch.id)
    }
  }

  return ids.length > 1 ? { isRead: targetRead, ids } : null
}

/**
 * Toggles a single chapter, or a contiguous range when Shift is held.
 *
 * The range follows the target's next state: Shift-clicking an unselected row
 * adds the span between the anchor and that row; Shift-clicking an already
 * selected row clears the span instead.
 */
export function toggleSelectionRange(
  idsInOrder: readonly number[],
  selected: ReadonlySet<number>,
  anchorId: number | null,
  targetId: number,
  shiftKey: boolean,
): Set<number> {
  const next = new Set(selected)
  const add = !selected.has(targetId)

  if (shiftKey && anchorId !== null) {
    const start = idsInOrder.indexOf(anchorId)
    const end = idsInOrder.indexOf(targetId)
    if (start !== -1 && end !== -1) {
      const [lo, hi] = start < end ? [start, end] : [end, start]
      for (let i = lo; i <= hi; i++) {
        if (add) next.add(idsInOrder[i])
        else next.delete(idsInOrder[i])
      }
      return next
    }
  }

  if (add) next.add(targetId)
  else next.delete(targetId)
  return next
}

/** Queue entries currently in ERROR state, in queue order, for manual retry. */
export function failedQueueIds(
  queue: readonly { state: string; chapter: { id: number } }[],
): number[] {
  return queue.filter((item) => item.state === 'ERROR').map((item) => item.chapter.id)
}

export interface DownloadUpdateResult<T> {
  queue: T[]
  /**
   * True when a non-QUEUED delta named a chapter absent from the local queue.
   *
   * Suwayomi coalesces updates on a 1s sample, so a chapter enqueued elsewhere
   * (auto-download or another client) can arrive as PROGRESS first without a
   * preceding QUEUED event. Rather than guessing whether the chapter is newly
   * active or a late event from a cancelled download, the caller reconciles
   * against the server's authoritative snapshot.
   */
  needsRefresh: boolean
}

/**
 * Applies subscription deltas to the current download queue.
 *
 * Only QUEUED may add an unseen chapter directly. Other deltas for chapters
 * not in the local queue leave the list untouched (so a late event after
 * cancellation never resurrects a ghost row) and flag `needsRefresh` so the
 * provider pulls the authoritative snapshot from the server.
 */
export function applyDownloadUpdates<
  T extends { position: number; chapter: { id: number } },
>(
  current: readonly T[],
  updates: readonly { type: string; download?: T | null }[],
): DownloadUpdateResult<T> {
  const byId = new Map(current.map((item) => [item.chapter.id, item]))
  const removedInBatch = new Set<number>()
  let needsRefresh = false

  for (const u of updates) {
    const item = u.download
    if (!item) continue
    const id = item.chapter.id
    switch (u.type) {
      case 'DEQUEUED':
      case 'FINISHED':
        byId.delete(id)
        removedInBatch.add(id)
        break
      case 'QUEUED':
        removedInBatch.delete(id)
        byId.set(id, item)
        break
      default:
        if (byId.has(id)) {
          byId.set(id, item)
        } else if (!removedInBatch.has(id)) {
          needsRefresh = true
        }
    }
  }
  return {
    queue: [...byId.values()].sort((a, b) => a.position - b.position),
    needsRefresh,
  }
}
