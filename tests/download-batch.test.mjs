import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const {
  chaptersToDownload,
  downloadedChapterIds,
  filterChapters,
  queuedChapterIds,
  partitionSelection,
  chaptersPreviousToToggleRead,
  toggleSelectionRange,
  failedQueueIds,
  applyDownloadUpdates,
} = await loadUtility('../src/renderer/src/lib/downloads/batch.ts')

const chapters = [
  { id: 40, isRead: false, isDownloaded: false },
  { id: 30, isRead: false, isDownloaded: true },
  { id: 20, isRead: false, isDownloaded: false },
  { id: 10, isRead: true, isDownloaded: false },
]

test('chaptersToDownload preserves default chapter order and skips downloaded or queued chapters', () => {
  const queued = new Set([20])
  assert.deepEqual(chaptersToDownload(chapters, queued, 'unread'), [40])
  assert.deepEqual(chaptersToDownload(chapters, queued, 'all'), [40, 10])
  assert.deepEqual(chaptersToDownload(chapters, new Set(), 'unread'), [40, 20])
  assert.deepEqual(chaptersToDownload(chapters, new Set(), 'all'), [40, 20, 10])
})

test('downloadedChapterIds and queuedChapterIds preserve chapter list order', () => {
  assert.deepEqual(downloadedChapterIds(chapters), [30])
  assert.deepEqual(queuedChapterIds(chapters, new Set([10, 40, 999])), [40, 10])
})

test('partitionSelection splits selected chapters into download, cancel, delete, and read buckets', () => {
  const selected = new Set([40, 30, 20, 10])
  const queued = new Set([20])
  assert.deepEqual(partitionSelection(chapters, selected, queued), {
    toDownload: [40, 10],
    toCancel: [20],
    toDelete: [30],
    toMarkRead: [40, 30, 20],
    toMarkUnread: [10],
  })
})

test('chaptersPreviousToToggleRead follows sourceOrder regardless of display sort and skips unchanged rows', () => {
  const desc = [
    { id: 5, isRead: false, sourceOrder: 5 },
    { id: 4, isRead: false, sourceOrder: 4 },
    { id: 3, isRead: true, sourceOrder: 3 },
    { id: 2, isRead: false, sourceOrder: 2 },
    { id: 1, isRead: true, sourceOrder: 1 },
  ]
  const asc = [...desc].reverse()

  // Unread pivot (ch 4): marks itself and earlier unread ch 2, never newer ch 5,
  // regardless of whether the UI list is sorted descending or ascending.
  assert.deepEqual(chaptersPreviousToToggleRead(desc, new Set([4])), {
    isRead: true,
    ids: [4, 2],
  })
  assert.deepEqual(chaptersPreviousToToggleRead(asc, new Set([4])), {
    isRead: true,
    ids: [2, 4],
  })

  // Read pivot (ch 3): marks itself and earlier read ch 1, skipping unread ch 2.
  assert.deepEqual(chaptersPreviousToToggleRead(desc, new Set([3])), {
    isRead: false,
    ids: [3, 1],
  })
  assert.deepEqual(chaptersPreviousToToggleRead(asc, new Set([3])), {
    isRead: false,
    ids: [1, 3],
  })

  // Pivot with no earlier chapters needing a state change returns null.
  assert.equal(chaptersPreviousToToggleRead(desc, new Set([2])), null)

  // First chapter or multi-selection returns null.
  assert.equal(chaptersPreviousToToggleRead(desc, new Set([1])), null)
  assert.equal(chaptersPreviousToToggleRead(desc, new Set([5, 4])), null)
})

test('toggleSelectionRange toggles single items and applies Shift-click ranges', () => {
  const ids = [40, 30, 20, 10]

  const first = toggleSelectionRange(ids, new Set(), null, 40, false)
  assert.deepEqual([...first], [40])

  const span = toggleSelectionRange(ids, first, 40, 20, true)
  assert.deepEqual([...span], [40, 30, 20])

  // Shift-clicking an already selected row clears the span in either direction.
  const trimmed = toggleSelectionRange(ids, span, 20, 30, true)
  assert.deepEqual([...trimmed], [40])

  // Missing anchor falls back to toggling the target row alone.
  const fallback = toggleSelectionRange(ids, new Set([10]), 999, 20, true)
  assert.deepEqual([...fallback], [10, 20])
})

test('failedQueueIds selects only ERROR entries in queue order', () => {
  const queue = [
    { state: 'DOWNLOADING', chapter: { id: 1 } },
    { state: 'ERROR', chapter: { id: 2 } },
    { state: 'QUEUED', chapter: { id: 3 } },
    { state: 'ERROR', chapter: { id: 4 } },
  ]
  assert.deepEqual(failedQueueIds(queue), [2, 4])
  assert.deepEqual(failedQueueIds([]), [])
})

test('filterChapters shows all chapters or downloaded only while preserving order', () => {
  assert.deepEqual(
    filterChapters(chapters, { downloadedOnly: false }).map((c) => c.id),
    [40, 30, 20, 10],
  )
  assert.deepEqual(
    filterChapters(chapters, { downloadedOnly: true }).map((c) => c.id),
    [30],
  )
})

test('applyDownloadUpdates does not resurrect cancelled chapters and flags unknown non-QUEUED deltas for refresh', () => {
  const initial = [
    { position: 0, state: 'DOWNLOADING', chapter: { id: 1 } },
    { position: 1, state: 'QUEUED', chapter: { id: 2 } },
  ]

  // Cancelling chapter 1 followed by a late STOPPED/PROGRESS event in the same batch must not resurrect it or trigger a refresh.
  const afterCancel = applyDownloadUpdates(initial, [
    { type: 'DEQUEUED', download: { position: 0, state: 'QUEUED', chapter: { id: 1 } } },
    { type: 'STOPPED', download: { position: 0, state: 'QUEUED', chapter: { id: 1 } } },
    { type: 'PROGRESS', download: { position: 0, state: 'QUEUED', chapter: { id: 1 } } },
  ])
  assert.deepEqual(
    afterCancel.queue.map((i) => i.chapter.id),
    [2],
  )
  assert.equal(afterCancel.needsRefresh, false)

  // Updating an existing item and adding a newly QUEUED item still works in position order without a refresh.
  const afterQueueAndProgress = applyDownloadUpdates(afterCancel.queue, [
    { type: 'PROGRESS', download: { position: 1, state: 'DOWNLOADING', chapter: { id: 2 } } },
    { type: 'QUEUED', download: { position: 0, state: 'QUEUED', chapter: { id: 3 } } },
  ])
  assert.deepEqual(
    afterQueueAndProgress.queue.map((i) => ({ id: i.chapter.id, state: i.state })),
    [
      { id: 3, state: 'QUEUED' },
      { id: 2, state: 'DOWNLOADING' },
    ],
  )
  assert.equal(afterQueueAndProgress.needsRefresh, false)

  // A PROGRESS event for an unseen chapter (e.g. enqueued externally within the 1s sample) leaves the queue clean and requests an authoritative refresh.
  const afterExternalStart = applyDownloadUpdates(afterQueueAndProgress.queue, [
    { type: 'PROGRESS', download: { position: 2, state: 'DOWNLOADING', chapter: { id: 99 } } },
  ])
  assert.deepEqual(
    afterExternalStart.queue.map((i) => i.chapter.id),
    [3, 2],
  )
  assert.equal(afterExternalStart.needsRefresh, true)
})
