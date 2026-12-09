import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { filterBookmarkedChapters, groupBookmarksByManga } = await loadUtility(
  '../src/renderer/src/lib/bookmarks/group.ts',
)
const { matchesLibraryFilters, DEFAULT_FILTERS } = await loadUtility(
  '../src/renderer/src/lib/library/controls.ts',
)
const { filterChapters, DEFAULT_CHAPTER_FILTERS } = await loadUtility(
  '../src/renderer/src/lib/chapters/controls.ts',
)

function makeBookmark(overrides) {
  return {
    id: 1,
    name: 'Chapter 1',
    chapterNumber: 1,
    uploadDate: '0',
    isRead: false,
    isBookmarked: true,
    isDownloaded: false,
    lastPageRead: 0,
    pageCount: 20,
    sourceOrder: 1,
    manga: {
      id: 10,
      title: 'One Piece',
      thumbnailUrl: null,
      inLibrary: true,
      source: { displayName: 'Source A' },
    },
    ...overrides,
  }
}

test('groupBookmarksByManga groups by manga alphabetically and orders chapters newest first', () => {
  const items = [
    makeBookmark({ id: 1, sourceOrder: 10, manga: { id: 2, title: 'Vagabond', inLibrary: true } }),
    makeBookmark({ id: 2, sourceOrder: 5, manga: { id: 1, title: 'Berserk', inLibrary: true } }),
    makeBookmark({ id: 3, sourceOrder: 12, manga: { id: 1, title: 'Berserk', inLibrary: true } }),
  ]

  const groups = groupBookmarksByManga(items)
  assert.deepEqual(
    groups.map((g) => g.manga.title),
    ['Berserk', 'Vagabond'],
  )
  assert.deepEqual(
    groups[0].chapters.map((c) => c.id),
    [3, 2],
  )
})

test('filterBookmarkedChapters matches diacritic-insensitively on title or chapter name', () => {
  const items = [
    makeBookmark({ id: 1, name: 'Prologue', manga: { id: 1, title: 'Café Alpha', inLibrary: true } }),
    makeBookmark({ id: 2, name: 'Climax', manga: { id: 2, title: 'Kingdom', inLibrary: true } }),
  ]

  assert.deepEqual(
    filterBookmarkedChapters(items, 'cafe').map((c) => c.id),
    [1],
  )
  assert.deepEqual(
    filterBookmarkedChapters(items, 'climax').map((c) => c.id),
    [2],
  )
})

test('library and chapter tri-state bookmarked filters include and exclude accurately', () => {
  const withBm = {
    id: 1,
    title: 'A',
    inLibraryAt: '1',
    status: 'ONGOING',
    unreadCount: 1,
    downloadCount: 0,
    bookmarkCount: 2,
    chapters: { totalCount: 5 },
    lastReadChapter: null,
  }
  const withoutBm = { ...withBm, id: 2, bookmarkCount: 0 }

  assert.equal(matchesLibraryFilters(withBm, { ...DEFAULT_FILTERS, bookmarked: 'include' }), true)
  assert.equal(matchesLibraryFilters(withoutBm, { ...DEFAULT_FILTERS, bookmarked: 'include' }), false)
  assert.equal(matchesLibraryFilters(withBm, { ...DEFAULT_FILTERS, bookmarked: 'exclude' }), false)
  assert.equal(matchesLibraryFilters(withoutBm, { ...DEFAULT_FILTERS, bookmarked: 'exclude' }), true)

  const chs = [
    { id: 1, name: 'Ch 1', chapterNumber: 1, sourceOrder: 1, uploadDate: '0', isRead: false, isDownloaded: false, isBookmarked: true },
    { id: 2, name: 'Ch 2', chapterNumber: 2, sourceOrder: 2, uploadDate: '0', isRead: false, isDownloaded: false, isBookmarked: false },
  ]
  assert.deepEqual(
    filterChapters(chs, { ...DEFAULT_CHAPTER_FILTERS, bookmarked: 'include' }).map((c) => c.id),
    [1],
  )
  assert.deepEqual(
    filterChapters(chs, { ...DEFAULT_CHAPTER_FILTERS, bookmarked: 'exclude' }).map((c) => c.id),
    [2],
  )
})
