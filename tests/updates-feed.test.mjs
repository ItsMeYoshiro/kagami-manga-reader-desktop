import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const {
  toEpochMillis,
  chapterReleaseMillis,
  localDayKey,
  classifyDayBucket,
  groupUpdateEntries,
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
    fetchedAt: String(Math.floor(NOW / 1000)),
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

test('chapterReleaseMillis prefers plausible uploadDate and falls back to fetchedAt', () => {
  const validUpload = NOW - 2 * 3600_000
  const fetchedSec = Math.floor((NOW - 60_000) / 1000)

  assert.equal(
    chapterReleaseMillis({ uploadDate: String(validUpload), fetchedAt: String(fetchedSec) }, NOW),
    validUpload,
  )
  // Zero uploadDate falls back to fetchedAt (scaled from seconds to ms).
  assert.equal(
    chapterReleaseMillis({ uploadDate: '0', fetchedAt: String(fetchedSec) }, NOW),
    fetchedSec * 1000,
  )
  // Bogus far-future uploadDate falls back to fetchedAt.
  assert.equal(
    chapterReleaseMillis(
      { uploadDate: String(NOW + 30 * DAY), fetchedAt: String(fetchedSec) },
      NOW,
    ),
    fetchedSec * 1000,
  )
})

test('groupUpdateEntries buckets by Today, Yesterday, and older dates while collapsing same-day manga batches', () => {
  const today1 = NOW - 1 * 3600_000
  const today2 = NOW - 2 * 3600_000
  const yesterday = NOW - DAY
  const older = NOW - 4 * DAY

  const chapters = [
    makeChapter({
      id: 102,
      chapterNumber: 102,
      uploadDate: String(today1),
      isRead: false,
      manga: { id: 1, title: 'One Piece' },
    }),
    makeChapter({
      id: 101,
      chapterNumber: 101,
      uploadDate: String(today2),
      isRead: true,
      manga: { id: 1, title: 'One Piece' },
    }),
    makeChapter({
      id: 200,
      chapterNumber: 50,
      uploadDate: String(today2),
      isRead: false,
      manga: { id: 2, title: 'Eleceed' },
    }),
    makeChapter({
      id: 300,
      chapterNumber: 10,
      uploadDate: String(yesterday),
      isRead: false,
      manga: { id: 3, title: 'Blue Lock' },
    }),
    makeChapter({
      id: 400,
      chapterNumber: 100,
      uploadDate: String(older),
      isRead: true,
      manga: { id: 1, title: 'One Piece' },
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
