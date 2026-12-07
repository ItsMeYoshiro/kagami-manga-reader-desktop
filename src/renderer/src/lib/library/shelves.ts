/**
 * Pure helpers for library shelves (categories).
 *
 * Kept free of React and GraphQL imports so counts, grouping, and ordering
 * logic can be tested directly under Node's test runner.
 */

export interface ShelfManga {
  id: number
  unreadCount: number
  chapters: { totalCount: number }
  categories: { nodes: readonly { id: number }[] }
}

export interface ShelfSummary {
  titles: number
  chapters: number
  unread: number
}

/** Totals for one shelf (or the whole library): titles, chapters, and unread. */
export function summarizeShelf(items: readonly ShelfManga[]): ShelfSummary {
  let chapters = 0
  let unread = 0
  for (const m of items) {
    chapters += m.chapters.totalCount
    unread += m.unreadCount
  }
  return { titles: items.length, chapters, unread }
}

/** Number of library titles filed in each category id. */
export function countTitlesByCategory(items: readonly ShelfManga[]): Map<number, number> {
  const counts = new Map<number, number>()
  for (const m of items) {
    for (const c of m.categories.nodes) {
      counts.set(c.id, (counts.get(c.id) ?? 0) + 1)
    }
  }
  return counts
}
