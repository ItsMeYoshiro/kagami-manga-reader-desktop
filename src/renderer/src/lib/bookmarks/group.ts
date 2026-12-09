/**
 * Pure grouping and search helpers for bookmarked chapters across the library.
 *
 * Kept free of React and GraphQL imports so Node's test runner can exercise
 * grouping and filtering directly.
 */

export interface BookmarkedChapterItem {
  id: number
  name: string
  chapterNumber: number
  uploadDate: string
  isRead: boolean
  isBookmarked: boolean
  isDownloaded: boolean
  lastPageRead: number
  pageCount: number
  sourceOrder: number
  manga: {
    id: number
    title: string
    thumbnailUrl?: string | null
    inLibrary: boolean
    source?: { displayName: string } | null
  }
}

export interface MangaBookmarkGroup<T extends BookmarkedChapterItem = BookmarkedChapterItem> {
  manga: T['manga']
  chapters: T[]
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

export function filterBookmarkedChapters<T extends BookmarkedChapterItem>(
  chapters: readonly T[],
  query: string,
): T[] {
  const needle = normalize(query.trim())
  if (!needle) return [...chapters]
  return chapters.filter(
    (c) => normalize(c.manga.title).includes(needle) || normalize(c.name).includes(needle),
  )
}

/**
 * Groups bookmarked chapters by manga, sorting groups alphabetically by title
 * and chapters newest-first (`sourceOrder` descending) inside each group.
 */
export function groupBookmarksByManga<T extends BookmarkedChapterItem>(
  chapters: readonly T[],
  locale = 'en',
): MangaBookmarkGroup<T>[] {
  const byManga = new Map<number, MangaBookmarkGroup<T>>()

  for (const ch of chapters) {
    let group = byManga.get(ch.manga.id)
    if (!group) {
      group = { manga: ch.manga, chapters: [] }
      byManga.set(ch.manga.id, group)
    }
    group.chapters.push(ch)
  }

  return [...byManga.values()]
    .map((group) => ({
      manga: group.manga,
      chapters: [...group.chapters].sort((a, b) => b.sourceOrder - a.sourceOrder),
    }))
    .sort((a, b) => a.manga.title.localeCompare(b.manga.title, locale))
}
