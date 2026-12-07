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

export interface CategoryShelf<T extends ShelfManga> {
  id: number
  name: string
  items: T[]
  summary: ShelfSummary
}

export interface GroupedLibrary<T extends ShelfManga> {
  shelves: CategoryShelf<T>[]
  uncategorized: {
    items: T[]
    summary: ShelfSummary
  }
}

/**
 * Groups library titles by category in category order.
 *
 * A title filed in multiple categories appears on each of those shelves.
 * Titles not assigned to any visible category are collected into
 * `uncategorized` so nothing in the library disappears in the stacked view.
 */
export function groupLibraryByCategory<T extends ShelfManga>(
  items: readonly T[],
  categories: readonly { id: number; name: string }[],
): GroupedLibrary<T> {
  const visibleIds = new Set(categories.map((c) => c.id))
  const byCategory = new Map<number, T[]>(categories.map((c) => [c.id, []]))
  const uncategorizedItems: T[] = []

  for (const m of items) {
    let placed = false
    for (const c of m.categories.nodes) {
      if (!visibleIds.has(c.id)) continue
      byCategory.get(c.id)?.push(m)
      placed = true
    }
    if (!placed) uncategorizedItems.push(m)
  }

  return {
    shelves: categories.map((c) => {
      const shelfItems = byCategory.get(c.id) ?? []
      return {
        id: c.id,
        name: c.name,
        items: shelfItems,
        summary: summarizeShelf(shelfItems),
      }
    }),
    uncategorized: {
      items: uncategorizedItems,
      summary: summarizeShelf(uncategorizedItems),
    },
  }
}
