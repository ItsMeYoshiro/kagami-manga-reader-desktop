/**
 * Pure search, tri-state filter, sort, and display logic for the Library view.
 *
 * Kept free of React and GraphQL imports so every rule can be exercised
 * directly under Node's test runner.
 */

export type TriState = 'off' | 'include' | 'exclude'

export type LibraryFilterKey = 'completed' | 'started' | 'downloaded' | 'unread' | 'bookmarked'

export interface LibraryFilters {
  completed: TriState
  started: TriState
  downloaded: TriState
  unread: TriState
  bookmarked: TriState
}

export type SortField = 'dateAdded' | 'totalChapters' | 'unread' | 'name'
export type SortDirection = 'asc' | 'desc'

export interface LibrarySort {
  field: SortField
  direction: SortDirection
}

export type LibraryDisplayMode = 'overlay' | 'comfortable' | 'coverOnly'

export interface LibraryDisplaySettings {
  mode: LibraryDisplayMode
  showDownloadedBadge: boolean
  showUnreadBadge: boolean
  showTotalChaptersBadge: boolean
  showLanguage: boolean
  showSource: boolean
  showProgressBar: boolean
  showTitleCount: boolean
  showChapterCount: boolean
  showUnreadCount: boolean
}

export interface LibraryViewState {
  filters: LibraryFilters
  sort: LibrarySort
  display: LibraryDisplaySettings
}

export interface LibraryEntry {
  id: number
  title: string
  inLibraryAt: string
  status: string
  unreadCount: number
  downloadCount: number
  bookmarkCount?: number
  chapters: { totalCount: number }
  lastReadChapter: {
    isRead: boolean
    lastPageRead: number
    lastReadAt: string
  } | null
}

export const DEFAULT_FILTERS: LibraryFilters = {
  completed: 'off',
  started: 'off',
  downloaded: 'off',
  unread: 'off',
  bookmarked: 'off',
}

export const DEFAULT_SORT: LibrarySort = {
  field: 'dateAdded',
  direction: 'desc',
}

export const DEFAULT_DISPLAY: LibraryDisplaySettings = {
  mode: 'overlay',
  showDownloadedBadge: true,
  showUnreadBadge: true,
  showTotalChaptersBadge: false,
  showLanguage: false,
  showSource: false,
  showProgressBar: true,
  showTitleCount: true,
  showChapterCount: true,
  showUnreadCount: true,
}

export const DEFAULT_LIBRARY_VIEW: LibraryViewState = {
  filters: DEFAULT_FILTERS,
  sort: DEFAULT_SORT,
  display: DEFAULT_DISPLAY,
}

export const FILTER_KEYS: readonly LibraryFilterKey[] = [
  'completed',
  'started',
  'downloaded',
  'unread',
  'bookmarked',
]

export const SORT_FIELDS: readonly SortField[] = [
  'dateAdded',
  'totalChapters',
  'unread',
  'name',
]

export const DISPLAY_MODES: readonly LibraryDisplayMode[] = [
  'overlay',
  'comfortable',
  'coverOnly',
]

const TRI_STATES: readonly TriState[] = ['off', 'include', 'exclude']

/** Cycles a tri-state filter: off -> include -> exclude -> off. */
export function cycleTriState(state: TriState): TriState {
  if (state === 'off') return 'include'
  if (state === 'include') return 'exclude'
  return 'off'
}

export function activeFilterCount(filters: LibraryFilters): number {
  let count = 0
  for (const key of FILTER_KEYS) {
    if (filters[key] !== 'off') count++
  }
  return count
}

/**
 * Normalizes text for lightweight substring matching: lowercases and strips
 * combining diacritics so accented titles match plain queries cleanly.
 */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function matchesLibraryQuery(title: string, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true
  return normalizeSearchText(title).includes(normalizedQuery)
}

/**
 * Whether the user has started reading a title.
 *
 * Suwayomi returns a non-null `lastReadChapter` even for titles never opened,
 * with `isRead: false`, `lastPageRead: 0`, and `lastReadAt: "0"`. Checking
 * those fields avoids falsely flagging unread titles as started.
 */
export function isTitleStarted(m: LibraryEntry): boolean {
  if (m.chapters.totalCount > m.unreadCount) return true
  const last = m.lastReadChapter
  if (!last) return false
  return last.isRead || last.lastPageRead > 0 || Number(last.lastReadAt) > 0
}

export function isTitleCompleted(m: LibraryEntry): boolean {
  return m.status === 'COMPLETED' || m.status === 'PUBLISHING_FINISHED'
}

function matchesTriState(actual: boolean, expected: TriState): boolean {
  if (expected === 'off') return true
  return expected === 'include' ? actual : !actual
}

export function matchesLibraryFilters(m: LibraryEntry, filters: LibraryFilters): boolean {
  return (
    matchesTriState(isTitleCompleted(m), filters.completed) &&
    matchesTriState(isTitleStarted(m), filters.started) &&
    matchesTriState(m.downloadCount > 0, filters.downloaded) &&
    matchesTriState(m.unreadCount > 0, filters.unread) &&
    matchesTriState((m.bookmarkCount ?? 0) > 0, filters.bookmarked)
  )
}

/**
 * Selecting a different sort field enables it in its natural default order
 * (A->Z for name, highest/newest first for numbers and dates). Clicking the
 * active field again reverses direction.
 */
export function toggleSort(current: LibrarySort, field: SortField): LibrarySort {
  if (current.field === field) {
    return { field, direction: current.direction === 'asc' ? 'desc' : 'asc' }
  }
  return { field, direction: field === 'name' ? 'asc' : 'desc' }
}

export function sortLibrary<T extends LibraryEntry>(
  items: readonly T[],
  sort: LibrarySort,
  locale = 'en',
): T[] {
  const dir = sort.direction === 'asc' ? 1 : -1
  return [...items].sort((a, b) => {
    let diff = 0
    switch (sort.field) {
      case 'dateAdded':
        diff = (Number(a.inLibraryAt) || 0) - (Number(b.inLibraryAt) || 0)
        break
      case 'totalChapters':
        diff = a.chapters.totalCount - b.chapters.totalCount
        break
      case 'unread':
        diff = a.unreadCount - b.unreadCount
        break
      case 'name':
        diff = a.title.localeCompare(b.title, locale)
        break
    }
    if (diff !== 0) return diff * dir
    return a.id - b.id
  })
}

/** Filters by search query and tri-state filters, then applies the active sort. */
export function queryLibrary<T extends LibraryEntry>(
  items: readonly T[],
  options: {
    query: string
    filters: LibraryFilters
    sort: LibrarySort
    locale?: string
  },
): T[] {
  const needle = normalizeSearchText(options.query)
  const hasFilters = activeFilterCount(options.filters) > 0
  const filtered =
    !needle && !hasFilters
      ? items
      : items.filter(
          (m) =>
            matchesLibraryQuery(m.title, needle) &&
            matchesLibraryFilters(m, options.filters),
        )
  return sortLibrary(filtered, options.sort, options.locale)
}

/** Validates persisted view state field-by-field against current schemas. */
export function sanitizeLibraryViewState(raw: unknown): LibraryViewState {
  if (!raw || typeof raw !== 'object') return DEFAULT_LIBRARY_VIEW
  const obj = raw as Record<string, unknown>
  const f = (obj.filters && typeof obj.filters === 'object' ? obj.filters : {}) as Record<
    string,
    unknown
  >
  const s = (obj.sort && typeof obj.sort === 'object' ? obj.sort : {}) as Record<string, unknown>
  const d = (obj.display && typeof obj.display === 'object' ? obj.display : {}) as Record<
    string,
    unknown
  >

  const pickTri = (v: unknown): TriState =>
    typeof v === 'string' && (TRI_STATES as readonly string[]).includes(v)
      ? (v as TriState)
      : 'off'
  const pickBool = (v: unknown, fallback: boolean): boolean =>
    typeof v === 'boolean' ? v : fallback

  return {
    filters: {
      completed: pickTri(f.completed),
      started: pickTri(f.started),
      downloaded: pickTri(f.downloaded),
      unread: pickTri(f.unread),
      bookmarked: pickTri(f.bookmarked),
    },
    sort: {
      field:
        typeof s.field === 'string' && (SORT_FIELDS as readonly string[]).includes(s.field)
          ? (s.field as SortField)
          : DEFAULT_SORT.field,
      direction: s.direction === 'asc' || s.direction === 'desc' ? s.direction : DEFAULT_SORT.direction,
    },
    display: {
      mode:
        typeof d.mode === 'string' && (DISPLAY_MODES as readonly string[]).includes(d.mode)
          ? (d.mode as LibraryDisplayMode)
          : DEFAULT_DISPLAY.mode,
      showDownloadedBadge: pickBool(d.showDownloadedBadge, DEFAULT_DISPLAY.showDownloadedBadge),
      showUnreadBadge: pickBool(d.showUnreadBadge, DEFAULT_DISPLAY.showUnreadBadge),
      showTotalChaptersBadge: pickBool(
        d.showTotalChaptersBadge,
        DEFAULT_DISPLAY.showTotalChaptersBadge,
      ),
      showLanguage: pickBool(d.showLanguage, DEFAULT_DISPLAY.showLanguage),
      showSource: pickBool(d.showSource, DEFAULT_DISPLAY.showSource),
      showProgressBar: pickBool(d.showProgressBar, DEFAULT_DISPLAY.showProgressBar),
      showTitleCount: pickBool(d.showTitleCount, DEFAULT_DISPLAY.showTitleCount),
      showChapterCount: pickBool(d.showChapterCount, DEFAULT_DISPLAY.showChapterCount),
      showUnreadCount: pickBool(d.showUnreadCount, DEFAULT_DISPLAY.showUnreadCount),
    },
  }
}
