import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const {
  DEFAULT_HISTORY_HIDE,
  toEpochMillis,
  sanitizeHistoryHide,
  historyAfterCursor,
  isHistoryEntryHidden,
  hideHistoryEntry,
  clearHistoryBefore,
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

test('sanitizeHistoryHide recovers from malformed input and prunes stale per-chapter entries', () => {
  assert.deepEqual(sanitizeHistoryHide(null), DEFAULT_HISTORY_HIDE)
  assert.deepEqual(sanitizeHistoryHide('bad'), DEFAULT_HISTORY_HIDE)
  assert.deepEqual(
    sanitizeHistoryHide({
      clearedBeforeMs: 5000,
      hiddenByChapter: {
        1: 4000, // older than clearedBeforeMs -> pruned
        2: 7000, // newer than clearedBeforeMs -> kept
        bad: 9000,
        0: 9000,
      },
    }),
    { clearedBeforeMs: 5000, hiddenByChapter: { 2: 7000 } },
  )
})

test('local hide and clear hide matching timestamps while letting reopened chapters reappear', () => {
  const t1Sec = Math.floor((NOW - 3600_000) / 1000)
  const t2Sec = Math.floor((NOW - 60_000) / 1000)
  const ch = makeChapter({ id: 50, lastReadAt: String(t1Sec) })

  let hide = DEFAULT_HISTORY_HIDE
  assert.equal(isHistoryEntryHidden(ch, hide), false)

  // Removing hides that read timestamp.
  hide = hideHistoryEntry(hide, 50, toEpochMillis(ch.lastReadAt))
  assert.equal(isHistoryEntryHidden(ch, hide), true)

  // Reopening the chapter writes a newer lastReadAt on the server, so it reappears.
  const reopened = makeChapter({ id: 50, lastReadAt: String(t2Sec) })
  assert.equal(isHistoryEntryHidden(reopened, hide), false)

  // Clearing history advances the cutoff, prunes older per-chapter entries, and builds the server cursor.
  hide = clearHistoryBefore(hide, t2Sec * 1000)
  assert.equal(isHistoryEntryHidden(reopened, hide), true)
  assert.deepEqual(hide.hiddenByChapter, {})
  assert.equal(historyAfterCursor(hide.clearedBeforeMs), String(t2Sec))
  assert.equal(historyAfterCursor(0), '0')

  // A chapter read after the clear cutoff shows up again.
  const newer = makeChapter({ id: 50, lastReadAt: String(t2Sec + 5) })
  assert.equal(isHistoryEntryHidden(newer, hide), false)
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
