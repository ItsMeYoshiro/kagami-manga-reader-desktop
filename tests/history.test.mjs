import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const {
  DEFAULT_HISTORY_HIDE,
  toEpochMillis,
  sanitizeHistoryHide,
  historyAfterCursor,
  isHistoryEntryHidden,
  hideHistoryManga,
  clearHistoryBefore,
  dedupeHistoryByManga,
  filterHistoryEntries,
  groupHistoryByDay,
} = await loadUtility('../src/renderer/src/lib/history/entries.ts')

const DAY = 86_400_000
const NOW = new Date(2026, 11, 14, 12, 0, 0).getTime()

function makeChapter(overrides) {
  return {
    id: 100,
    name: 'Chapter 1',
    chapterNumber: 1,
    lastReadAt: String(Math.floor((NOW - 1000) / 1000)),
    lastPageRead: 4,
    pageCount: 20,
    isRead: false,
    manga: {
      id: 1,
      title: 'One Piece',
      thumbnailUrl: null,
      source: { displayName: 'Source X' },
    },
    ...overrides,
  }
}

test('sanitizeHistoryHide recovers from malformed input and prunes stale per-manga entries', () => {
  assert.deepEqual(sanitizeHistoryHide(null), DEFAULT_HISTORY_HIDE)
  assert.deepEqual(sanitizeHistoryHide('bad'), DEFAULT_HISTORY_HIDE)
  assert.deepEqual(
    sanitizeHistoryHide({
      clearedBeforeMs: 5000,
      hiddenByManga: {
        1: 4000, // older than clearedBeforeMs -> pruned
        2: 7000, // newer than clearedBeforeMs -> kept
        bad: 9000,
        0: 9000,
      },
    }),
    { clearedBeforeMs: 5000, hiddenByManga: { 2: 7000 } },
  )
})

test('per-manga hide suppresses older chapters of the same title until a newer read occurs', () => {
  const t0Sec = Math.floor((NOW - 7200_000) / 1000)
  const t1Sec = Math.floor((NOW - 3600_000) / 1000)
  const t2Sec = Math.floor((NOW - 60_000) / 1000)
  const olderChapter = makeChapter({ id: 49, lastReadAt: String(t0Sec), manga: { id: 10, title: 'One Piece' } })
  const latestChapter = makeChapter({ id: 50, lastReadAt: String(t1Sec), manga: { id: 10, title: 'One Piece' } })
  const otherManga = makeChapter({ id: 60, lastReadAt: String(t1Sec), manga: { id: 20, title: 'Eleceed' } })

  let hide = DEFAULT_HISTORY_HIDE
  assert.equal(isHistoryEntryHidden(latestChapter, hide), false)

  // Removing manga 10 hides both its latest chapter and any older chapters of that manga.
  hide = hideHistoryManga(hide, 10, toEpochMillis(latestChapter.lastReadAt))
  assert.equal(isHistoryEntryHidden(latestChapter, hide), true)
  assert.equal(isHistoryEntryHidden(olderChapter, hide), true)
  assert.equal(isHistoryEntryHidden(otherManga, hide), false)

  // Reading any chapter of manga 10 later writes a newer lastReadAt on the server, so it reappears.
  const reopened = makeChapter({ id: 51, lastReadAt: String(t2Sec), manga: { id: 10, title: 'One Piece' } })
  assert.equal(isHistoryEntryHidden(reopened, hide), false)

  // Clearing history advances the cutoff, prunes older per-manga entries, and builds the server cursor.
  hide = clearHistoryBefore(hide, t2Sec * 1000)
  assert.equal(isHistoryEntryHidden(reopened, hide), true)
  assert.deepEqual(hide.hiddenByManga, {})
  assert.equal(historyAfterCursor(hide.clearedBeforeMs), String(t2Sec))
  assert.equal(historyAfterCursor(0), '0')

  // A chapter read after the clear cutoff shows up again.
  const newer = makeChapter({ id: 52, lastReadAt: String(t2Sec + 5), manga: { id: 10, title: 'One Piece' } })
  assert.equal(isHistoryEntryHidden(newer, hide), false)
})

test('dedupeHistoryByManga keeps only the most recent chapter per manga across pages', () => {
  const entries = [
    makeChapter({ id: 103, name: 'Ch 3', manga: { id: 1, title: 'One Piece' } }),
    makeChapter({ id: 102, name: 'Ch 2', manga: { id: 1, title: 'One Piece' } }),
    makeChapter({ id: 201, name: 'Ch 10', manga: { id: 2, title: 'Eleceed' } }),
    makeChapter({ id: 101, name: 'Ch 1', manga: { id: 1, title: 'One Piece' } }),
    makeChapter({ id: 200, name: 'Ch 9', manga: { id: 2, title: 'Eleceed' } }),
  ]

  assert.deepEqual(
    dedupeHistoryByManga(entries).map((e) => e.id),
    [103, 201],
  )
})

test('filterHistoryEntries matches diacritic-insensitively and groupHistoryByDay buckets by local day', () => {
  const todaySec = Math.floor((NOW - 1800_000) / 1000)
  const yesterdaySec = Math.floor((NOW - DAY) / 1000)
  const olderSec = Math.floor((NOW - 4 * DAY) / 1000)

  const entries = [
    makeChapter({
      id: 1,
      name: 'Prologue',
      lastReadAt: String(todaySec),
      manga: { id: 10, title: 'Pokémon Adventures' },
    }),
    makeChapter({
      id: 2,
      name: 'Chapter 12',
      lastReadAt: String(yesterdaySec),
      manga: { id: 11, title: 'Eleceed' },
    }),
    makeChapter({
      id: 3,
      name: 'Chapter 1',
      lastReadAt: String(olderSec),
      manga: { id: 12, title: 'Blue Lock' },
    }),
  ]

  assert.deepEqual(
    filterHistoryEntries(entries, 'pokemon').map((e) => e.id),
    [1],
  )
  assert.deepEqual(
    filterHistoryEntries(entries, 'chapter 12').map((e) => e.id),
    [2],
  )

  const groups = groupHistoryByDay(entries, NOW)
  assert.equal(groups.length, 3)
  assert.equal(groups[0].kind, 'today')
  assert.equal(groups[1].kind, 'yesterday')
  assert.equal(groups[2].kind, 'date')
})
