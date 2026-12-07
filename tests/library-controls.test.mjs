import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const {
  DEFAULT_FILTERS,
  DEFAULT_SORT,
  cycleTriState,
  activeFilterCount,
  matchesLibraryQuery,
  normalizeSearchText,
  isTitleStarted,
  matchesLibraryFilters,
  toggleSort,
  sortLibrary,
  queryLibrary,
  sanitizeLibraryViewState,
} = await loadUtility('../src/renderer/src/lib/library/controls.ts')

const sample = [
  {
    id: 1,
    title: 'One Piece',
    inLibraryAt: '100',
    status: 'ONGOING',
    unreadCount: 10,
    downloadCount: 0,
    chapters: { totalCount: 10 },
    // Suwayomi returns a non-null lastReadChapter with lastReadAt="0" for unopened titles.
    lastReadChapter: { isRead: false, lastPageRead: 0, lastReadAt: '0' },
  },
  {
    id: 2,
    title: 'Blame!',
    inLibraryAt: '300',
    status: 'COMPLETED',
    unreadCount: 0,
    downloadCount: 5,
    chapters: { totalCount: 66 },
    lastReadChapter: { isRead: true, lastPageRead: 20, lastReadAt: '1700000000' },
  },
  {
    id: 3,
    title: 'Café Terrace',
    inLibraryAt: '200',
    status: 'PUBLISHING_FINISHED',
    unreadCount: 2,
    downloadCount: 1,
    chapters: { totalCount: 12 },
    lastReadChapter: { isRead: false, lastPageRead: 4, lastReadAt: '1700000500' },
  },
]

test('search matches case- and diacritic-insensitively', () => {
  assert.equal(matchesLibraryQuery('Café Terrace', normalizeSearchText('cafe')), true)
  assert.equal(matchesLibraryQuery('One Piece', normalizeSearchText('PIECE')), true)
  assert.equal(matchesLibraryQuery('Blame!', normalizeSearchText('naruto')), false)
})

test('tri-state filter cycles off -> include -> exclude -> off', () => {
  assert.equal(cycleTriState('off'), 'include')
  assert.equal(cycleTriState('include'), 'exclude')
  assert.equal(cycleTriState('exclude'), 'off')
})

test('isTitleStarted ignores unopened Suwayomi placeholder lastReadChapter', () => {
  assert.equal(isTitleStarted(sample[0]), false)
  assert.equal(isTitleStarted(sample[1]), true)
  assert.equal(isTitleStarted(sample[2]), true)
})

test('matchesLibraryFilters supports include and exclude across all four criteria', () => {
  const onlyCompleted = { ...DEFAULT_FILTERS, completed: 'include' }
  const notCompleted = { ...DEFAULT_FILTERS, completed: 'exclude' }
  assert.deepEqual(
    sample.filter((m) => matchesLibraryFilters(m, onlyCompleted)).map((m) => m.id),
    [2, 3],
  )
  assert.deepEqual(
    sample.filter((m) => matchesLibraryFilters(m, notCompleted)).map((m) => m.id),
    [1],
  )

  const startedAndUnread = { ...DEFAULT_FILTERS, started: 'include', unread: 'include' }
  assert.equal(activeFilterCount(startedAndUnread), 2)
  assert.deepEqual(
    sample.filter((m) => matchesLibraryFilters(m, startedAndUnread)).map((m) => m.id),
    [3],
  )

  const notDownloaded = { ...DEFAULT_FILTERS, downloaded: 'exclude' }
  assert.deepEqual(
    sample.filter((m) => matchesLibraryFilters(m, notDownloaded)).map((m) => m.id),
    [1],
  )
})

test('toggleSort selects new fields with natural defaults and flips direction on second click', () => {
  const byName = toggleSort(DEFAULT_SORT, 'name')
  assert.deepEqual(byName, { field: 'name', direction: 'asc' })
  assert.deepEqual(toggleSort(byName, 'name'), { field: 'name', direction: 'desc' })

  const byUnread = toggleSort(byName, 'unread')
  assert.deepEqual(byUnread, { field: 'unread', direction: 'desc' })
  assert.deepEqual(toggleSort(byUnread, 'unread'), { field: 'unread', direction: 'asc' })
})

test('sortLibrary and queryLibrary order by dateAdded, totalChapters, unread, and name', () => {
  assert.deepEqual(
    sortLibrary(sample, { field: 'dateAdded', direction: 'desc' }).map((m) => m.id),
    [2, 3, 1],
  )
  assert.deepEqual(
    sortLibrary(sample, { field: 'totalChapters', direction: 'desc' }).map((m) => m.id),
    [2, 3, 1],
  )
  assert.deepEqual(
    sortLibrary(sample, { field: 'unread', direction: 'desc' }).map((m) => m.id),
    [1, 3, 2],
  )
  assert.deepEqual(
    sortLibrary(sample, { field: 'name', direction: 'asc' }, 'en').map((m) => m.id),
    [2, 3, 1],
  )
  assert.deepEqual(
    queryLibrary(sample, {
      query: 'e',
      filters: { ...DEFAULT_FILTERS, downloaded: 'include' },
      sort: { field: 'name', direction: 'desc' },
    }).map((m) => m.id),
    [3, 2],
  )
})

test('sanitizeLibraryViewState falls back safely on malformed stored data', () => {
  const clean = sanitizeLibraryViewState({
    filters: { completed: 'bogus', unread: 'exclude' },
    sort: { field: 'unknown', direction: 'asc' },
    display: {
      mode: 'comfortable',
      showLanguage: 'yes',
      showChapterCount: false,
      showUnreadCount: false,
      showTotalChaptersBadge: true,
    },
  })
  assert.equal(clean.filters.completed, 'off')
  assert.equal(clean.filters.unread, 'exclude')
  assert.deepEqual(clean.sort, { field: 'dateAdded', direction: 'asc' })
  assert.equal(clean.display.mode, 'comfortable')
  assert.equal(clean.display.showLanguage, false)
  assert.equal(clean.display.showChapterCount, false)
  assert.equal(clean.display.showUnreadCount, false)
  assert.equal(clean.display.showTotalChaptersBadge, true)
})
