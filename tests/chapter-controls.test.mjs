import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const ch = await loadUtility('../src/renderer/src/lib/chapters/controls.ts')

const SAMPLE = [
  {
    id: 1,
    name: 'Chapter 1: Beginning',
    chapterNumber: 1,
    sourceOrder: 1,
    uploadDate: '1700000000000',
    isRead: true,
    isDownloaded: true,
  },
  {
    id: 2,
    name: 'Chapter 2: Awakening',
    chapterNumber: 2,
    sourceOrder: 2,
    uploadDate: '1700500000000',
    isRead: false,
    isDownloaded: true,
  },
  {
    id: 3,
    name: 'Chapter 10: Climax',
    chapterNumber: 10,
    sourceOrder: 3,
    uploadDate: '1700200000000',
    isRead: false,
    isDownloaded: false,
  },
  {
    id: 4,
    name: 'Bonus Episode',
    chapterNumber: 1.5,
    sourceOrder: 4,
    uploadDate: '1700900000000',
    isRead: true,
    isDownloaded: false,
  },
]

test('tri-state chapter filters include and exclude downloaded and unread chapters', () => {
  assert.equal(ch.cycleTriFilter('off'), 'include')
  assert.equal(ch.cycleTriFilter('include'), 'exclude')
  assert.equal(ch.cycleTriFilter('exclude'), 'off')

  assert.deepEqual(
    ch.filterChapters(SAMPLE, { downloaded: 'include', unread: 'off' }).map((c) => c.id),
    [1, 2],
  )
  assert.deepEqual(
    ch.filterChapters(SAMPLE, { downloaded: 'exclude', unread: 'off' }).map((c) => c.id),
    [3, 4],
  )
  assert.deepEqual(
    ch.filterChapters(SAMPLE, { downloaded: 'off', unread: 'include' }).map((c) => c.id),
    [2, 3],
  )
  assert.deepEqual(
    ch.filterChapters(SAMPLE, { downloaded: 'off', unread: 'exclude' }).map((c) => c.id),
    [1, 4],
  )
  assert.deepEqual(
    ch.filterChapters(SAMPLE, { downloaded: 'include', unread: 'include' }).map((c) => c.id),
    [2],
  )
})

test('chapter sort defaults to source order desc and reverses on second click', () => {
  assert.deepEqual(ch.DEFAULT_CHAPTER_SORT, { field: 'source', direction: 'desc' })
  assert.deepEqual(
    ch.sortChapters(SAMPLE, ch.DEFAULT_CHAPTER_SORT).map((c) => c.id),
    [4, 3, 2, 1],
  )

  const flippedSource = ch.toggleChapterSort(ch.DEFAULT_CHAPTER_SORT, 'source')
  assert.deepEqual(flippedSource, { field: 'source', direction: 'asc' })
  assert.deepEqual(
    ch.sortChapters(SAMPLE, flippedSource).map((c) => c.id),
    [1, 2, 3, 4],
  )

  const byNum = ch.toggleChapterSort(ch.DEFAULT_CHAPTER_SORT, 'chapterNumber')
  assert.deepEqual(byNum, { field: 'chapterNumber', direction: 'desc' })
  assert.deepEqual(
    ch.sortChapters(SAMPLE, byNum).map((c) => c.id),
    [3, 2, 4, 1],
  )

  const byDate = ch.toggleChapterSort(ch.DEFAULT_CHAPTER_SORT, 'uploadDate')
  assert.deepEqual(byDate, { field: 'uploadDate', direction: 'desc' })
  assert.deepEqual(
    ch.sortChapters(SAMPLE, byDate).map((c) => c.id),
    [4, 2, 3, 1],
  )

  const byName = ch.toggleChapterSort(ch.DEFAULT_CHAPTER_SORT, 'name')
  assert.deepEqual(byName, { field: 'name', direction: 'asc' })
  assert.deepEqual(
    ch.sortChapters(SAMPLE, byName).map((c) => c.id),
    [4, 1, 2, 3],
  )
})

test('sanitizeChapterViewState recovers safely from malformed payloads and drops persisted filters', () => {
  assert.deepEqual(ch.sanitizeChapterViewState(null), ch.DEFAULT_CHAPTER_VIEW)
  const sanitized = ch.sanitizeChapterViewState({
    filters: { downloaded: 'include', unread: 'exclude' },
    sort: { field: 'name', direction: 'bad' },
    display: { titleMode: 'chapterNumber' },
  })
  assert.deepEqual(sanitized, {
    sort: { field: 'name', direction: 'asc' },
    display: { titleMode: 'chapterNumber' },
  })
  assert.equal('filters' in sanitized, false)
})

test('scopedChapterDownloadTargets adapts dynamically across all tri-state filter combinations', () => {
  const chapters = [
    { ...SAMPLE[0], id: 1, isRead: true, isDownloaded: true },
    { ...SAMPLE[1], id: 2, isRead: false, isDownloaded: true },
    { ...SAMPLE[2], id: 3, isRead: false, isDownloaded: false },
    { ...SAMPLE[3], id: 4, isRead: true, isDownloaded: false },
    { ...SAMPLE[3], id: 5, sourceOrder: 5, isRead: false, isDownloaded: false }, // queued
  ]
  const queued = new Set([5])
  const asc = { field: 'source', direction: 'asc' }
  const run = (filters) =>
    ch.scopedChapterDownloadTargets(ch.queryChapters(chapters, { filters, sort: asc }), queued)

  // Unfiltered
  assert.deepEqual(run({ downloaded: 'off', unread: 'off' }), {
    downloadUnread: [3],
    downloadAll: [3, 4],
    cancelQueued: [5],
    deleteDownloaded: [1, 2],
  })

  // Unread only: Download all === Download unread
  const unreadOnly = run({ downloaded: 'off', unread: 'include' })
  assert.deepEqual(unreadOnly.downloadAll, unreadOnly.downloadUnread)
  assert.deepEqual(unreadOnly, {
    downloadUnread: [3],
    downloadAll: [3],
    cancelQueued: [5],
    deleteDownloaded: [2],
  })

  // Hide unread (read only): Download unread is empty; Download all targets only read chapters
  assert.deepEqual(run({ downloaded: 'off', unread: 'exclude' }), {
    downloadUnread: [],
    downloadAll: [4],
    cancelQueued: [],
    deleteDownloaded: [1],
  })

  // Downloaded only: nothing to download or cancel; delete targets visible downloaded
  assert.deepEqual(run({ downloaded: 'include', unread: 'off' }), {
    downloadUnread: [],
    downloadAll: [],
    cancelQueued: [],
    deleteDownloaded: [1, 2],
  })

  // Downloaded only + Hide unread (read & downloaded): delete only read downloaded
  assert.deepEqual(run({ downloaded: 'include', unread: 'exclude' }), {
    downloadUnread: [],
    downloadAll: [],
    cancelQueued: [],
    deleteDownloaded: [1],
  })

  // Hide downloaded + Unread only: Download all === Download unread, nothing to delete
  const undownloadedUnread = run({ downloaded: 'exclude', unread: 'include' })
  assert.deepEqual(undownloadedUnread.downloadAll, undownloadedUnread.downloadUnread)
  assert.deepEqual(undownloadedUnread, {
    downloadUnread: [3],
    downloadAll: [3],
    cancelQueued: [5],
    deleteDownloaded: [],
  })
})
