import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const {
  INITIAL_IMPORT_MARGIN_MS,
  toEpochMillis,
  isInitialImportChapter,
  chapterUpdateMillis,
  localDayKey,
  classifyDayBucket,
  groupUpdateEntries,
  nextUpdatesPageParam,
  summarizeNewUpdates,
} = await loadUtility('../src/renderer/src/lib/updates/feed.ts')

const DAY = 86_400_000
// Midday local time avoids DST / midnight edge flakiness across timezones.
const NOW = new Date(2026, 11, 9, 12, 0, 0).getTime()

function makeChapter(overrides) {
  return {
    id: 1,
    name: 'Chapter 1',
    chapterNumber: 1,
    uploadDate: String(NOW - 3600_000),
    fetchedAt: String(Math.floor((NOW - 1800_000) / 1000)),
    isRead: false,
    isDownloaded: false,
    lastPageRead: 0,
    pageCount: 20,
    scanlator: null,
    manga: {
      id: 10,
      title: 'Series A',
      thumbnailUrl: null,
      inLibraryAt: String(Math.floor((NOW - 10 * DAY) / 1000)),
      source: { displayName: 'Source X' },
    },
    ...overrides,
  }
}

test('toEpochMillis normalizes Suwayomi epoch seconds and preserves milliseconds', () => {
  assert.equal(toEpochMillis('1796820664'), 1796820664000)
  assert.equal(toEpochMillis('1796779497411'), 1796779497411)
  assert.equal(toEpochMillis('0'), null)
  assert.equal(toEpochMillis(null), null)
  assert.equal(toEpochMillis('not-a-number'), null)
})

test('isInitialImportChapter hides chapters fetched before or alongside inLibraryAt within margin', () => {
  const addedAtSec = Math.floor((NOW - DAY) / 1000)
  const marginSec = Math.floor(INITIAL_IMPORT_MARGIN_MS / 1000)

  // Fetched before the user added the title while browsing.
  assert.equal(
    isInitialImportChapter({
      fetchedAt: String(addedAtSec - 600),
      manga: { inLibraryAt: String(addedAtSec) },
    }),
    true,
  )
  // Fetched at the exact moment or within the grace window of adding/restoring.
  assert.equal(
    isInitialImportChapter({
      fetchedAt: String(addedAtSec + marginSec),
      manga: { inLibraryAt: String(addedAtSec) },
    }),
    true,
  )
  // Fetched after the grace window in a subsequent update.
  assert.equal(
    isInitialImportChapter({
      fetchedAt: String(addedAtSec + marginSec + 60),
      manga: { inLibraryAt: String(addedAtSec) },
    }),
    false,
  )
  // Missing timestamps are not silently dropped.
  assert.equal(
    isInitialImportChapter({
      fetchedAt: String(addedAtSec),
      manga: { inLibraryAt: '0' },
    }),
    false,
  )
})

test('chapterUpdateMillis prefers fetchedAt and falls back to plausible uploadDate', () => {
  const validUpload = NOW - 2 * 3600_000
  const fetchedSec = Math.floor((NOW - 60_000) / 1000)

  assert.equal(
    chapterUpdateMillis({ uploadDate: String(validUpload), fetchedAt: String(fetchedSec) }, NOW),
    fetchedSec * 1000,
  )
  // Missing fetchedAt falls back to plausible uploadDate.
  assert.equal(
    chapterUpdateMillis({ uploadDate: String(validUpload), fetchedAt: '0' }, NOW),
    validUpload,
  )
  // Missing fetchedAt with bogus far-future uploadDate returns null.
  assert.equal(
    chapterUpdateMillis({ uploadDate: String(NOW + 30 * DAY), fetchedAt: '0' }, NOW),
    null,
  )
})

test('groupUpdateEntries skips initial imports and buckets by Today, Yesterday, and older dates', () => {
  const today1 = Math.floor((NOW - 1 * 3600_000) / 1000)
  const today2 = Math.floor((NOW - 2 * 3600_000) / 1000)
  const yesterday = Math.floor((NOW - DAY) / 1000)
  const older = Math.floor((NOW - 4 * DAY) / 1000)
  const oldLibrary = String(Math.floor((NOW - 30 * DAY) / 1000))

  const chapters = [
    // Newly added series whose entire catalog was fetched alongside inLibraryAt — must be hidden.
    makeChapter({
      id: 999,
      chapterNumber: 500,
      fetchedAt: String(today1),
      manga: { id: 9, title: 'Fresh Backup Restore', inLibraryAt: String(today1 - 30) },
    }),
    makeChapter({
      id: 102,
      chapterNumber: 102,
      fetchedAt: String(today1),
      isRead: false,
      manga: { id: 1, title: 'One Piece', inLibraryAt: oldLibrary },
    }),
    makeChapter({
      id: 101,
      chapterNumber: 101,
      fetchedAt: String(today2),
      isRead: true,
      manga: { id: 1, title: 'One Piece', inLibraryAt: oldLibrary },
    }),
    makeChapter({
      id: 200,
      chapterNumber: 50,
      fetchedAt: String(today2),
      isRead: false,
      manga: { id: 2, title: 'Eleceed', inLibraryAt: oldLibrary },
    }),
    makeChapter({
      id: 300,
      chapterNumber: 10,
      fetchedAt: String(yesterday),
      isRead: false,
      manga: { id: 3, title: 'Blue Lock', inLibraryAt: oldLibrary },
    }),
    makeChapter({
      id: 400,
      chapterNumber: 100,
      fetchedAt: String(older),
      isRead: true,
      manga: { id: 1, title: 'One Piece', inLibraryAt: oldLibrary },
    }),
  ]

  const groups = groupUpdateEntries(chapters, NOW)
  assert.equal(groups.length, 3)

  assert.equal(groups[0].kind, 'today')
  assert.equal(groups[0].dayKey, localDayKey(NOW))
  assert.equal(groups[0].entries.length, 2)
  assert.equal(groups[0].entries[0].manga.title, 'One Piece')
  assert.deepEqual(
    groups[0].entries[0].chapters.map((c) => c.id),
    [102, 101],
  )
  assert.equal(groups[0].entries[0].unreadCount, 1)
  assert.equal(groups[0].entries[1].manga.title, 'Eleceed')

  assert.equal(groups[1].kind, 'yesterday')
  assert.equal(groups[1].entries.length, 1)
  assert.equal(groups[1].entries[0].manga.title, 'Blue Lock')

  assert.equal(groups[2].kind, 'date')
  assert.equal(classifyDayBucket(groups[2].dayKey, NOW), 'date')
  assert.equal(groups[2].entries.length, 1)
  assert.equal(groups[2].entries[0].manga.title, 'One Piece')
  assert.equal(groups[2].entries[0].unreadCount, 0)
})

test('summarizeNewUpdates counts post-import chapters fetched since cutoff and deduplicates', () => {
  const runStart = NOW - 60_000
  const freshSec = Math.floor((NOW - 10_000) / 1000)
  const oldSec = Math.floor((NOW - 3600_000) / 1000)
  const oldLibrary = String(Math.floor((NOW - 10 * DAY) / 1000))

  const chapters = [
    // Initial import during the run — must not trigger a notification.
    makeChapter({
      id: 900,
      fetchedAt: String(freshSec),
      manga: { id: 9, title: 'Restored Series', inLibraryAt: String(freshSec - 5) },
    }),
    // Older chapter fetched before the run — ignored.
    makeChapter({
      id: 800,
      fetchedAt: String(oldSec),
      manga: { id: 8, title: 'Old Drop', inLibraryAt: oldLibrary },
    }),
    // New chapters discovered in this run across 2 titles (plus a duplicate ID).
    makeChapter({
      id: 102,
      fetchedAt: String(freshSec),
      manga: { id: 1, title: 'One Piece', inLibraryAt: oldLibrary },
    }),
    makeChapter({
      id: 102,
      fetchedAt: String(freshSec),
      manga: { id: 1, title: 'One Piece', inLibraryAt: oldLibrary },
    }),
    makeChapter({
      id: 101,
      fetchedAt: String(freshSec),
      manga: { id: 1, title: 'One Piece', inLibraryAt: oldLibrary },
    }),
    makeChapter({
      id: 201,
      fetchedAt: String(freshSec),
      manga: { id: 2, title: 'Eleceed', inLibraryAt: oldLibrary },
    }),
  ]

  const summary = summarizeNewUpdates(chapters, runStart, { hasNextPage: true })
  assert.deepEqual(summary, {
    fingerprint: '101,102,201',
    chapterCount: 3,
    mangaCount: 2,
    titles: ['One Piece', 'Eleceed'],
    // The page ended on a fresh row with hasNextPage: true, so more new rows may follow.
    overflowed: true,
  })

  // When the oldest row in the page is already older than runStart, no overflow occurred
  // even if older library chapters exist on subsequent pages.
  const bounded = summarizeNewUpdates(
    [
      makeChapter({
        id: 301,
        fetchedAt: String(freshSec),
        manga: { id: 1, title: 'One Piece', inLibraryAt: oldLibrary },
      }),
      makeChapter({
        id: 300,
        fetchedAt: String(oldSec),
        manga: { id: 1, title: 'One Piece', inLibraryAt: oldLibrary },
      }),
    ],
    runStart,
    { hasNextPage: true },
  )
  assert.equal(bounded.chapterCount, 1)
  assert.equal(bounded.overflowed, false)

  // Returns null when nothing new arrived after the cutoff.
  assert.equal(summarizeNewUpdates(chapters, NOW + 60_000), null)
})

test('nextUpdatesPageParam stops pagination after a zero-row scan', () => {
  assert.equal(nextUpdatesPageParam({ nodes: [makeChapter()], nextOffset: 1000, hasNextPage: true }), 1000)
  assert.equal(nextUpdatesPageParam({ nodes: [], nextOffset: 2000, hasNextPage: true }), undefined)
  assert.equal(nextUpdatesPageParam({ nodes: [makeChapter()], nextOffset: 1000, hasNextPage: false }), undefined)
})
