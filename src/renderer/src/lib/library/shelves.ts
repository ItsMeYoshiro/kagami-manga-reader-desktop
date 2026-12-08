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
 * When `hideEmpty` is set (e.g. while a search or filter is active), shelves
 * with no matching titles are omitted rather than claiming to be empty.
 */
export function groupLibraryByCategory<T extends ShelfManga>(
  items: readonly T[],
  categories: readonly { id: number; name: string }[],
  options?: { hideEmpty?: boolean },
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

  const shelves: CategoryShelf<T>[] = []
  for (const c of categories) {
    const shelfItems = byCategory.get(c.id) ?? []
    if (options?.hideEmpty && shelfItems.length === 0) continue
    shelves.push({
      id: c.id,
      name: c.name,
      items: shelfItems,
      summary: summarizeShelf(shelfItems),
    })
  }

  return {
    shelves,
    uncategorized: {
      items: uncategorizedItems,
      summary: summarizeShelf(uncategorizedItems),
    },
  }
}

/**
 * Target `position` for Suwayomi's `updateCategoryOrder` when moving a visible
 * category one step up (-1) or down (+1).
 *
 * Uses the neighbor's actual server `order` (clamped to >= 1, since Suwayomi
 * rejects `position <= 0`) rather than the visible array index, so hidden
 * categories such as an empty restored "Default" do not cause off-by-one jumps.
 */
export function reorderTargetPosition(
  categories: readonly { id: number; order: number }[],
  index: number,
  direction: -1 | 1,
): number | null {
  const neighbor = categories[index + direction]
  if (index < 0 || index >= categories.length || !neighbor) return null
  return Math.max(1, neighbor.order)
}

export type CategoryNameIssue = 'reserved' | 'duplicate'

/**
 * Checks whether a category name collides with the built-in "Default" shelf
 * or an existing category (case-insensitively).
 *
 * Suwayomi's `updateCategory` mutation does not reject the built-in "Default"
 * name the way `createCategory` does, and both creation and rename benefit
 * from distinguishing reserved names from duplicates instead of failing
 * silently or hiding an empty category.
 */
export function validateCategoryName(
  categories: readonly { id: number; name: string }[],
  candidate: string,
  ignoreId?: number,
  reservedNames: readonly string[] = ['Default'],
): CategoryNameIssue | null {
  const needle = candidate.trim().toLocaleLowerCase()
  if (!needle) return null
  if (reservedNames.some((name) => name.trim().toLocaleLowerCase() === needle)) return 'reserved'
  if (categories.some((c) => c.id !== ignoreId && c.name.trim().toLocaleLowerCase() === needle)) {
    return 'duplicate'
  }
  return null
}
