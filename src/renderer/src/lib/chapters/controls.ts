/**
 * Pure filtering, sorting, and display settings for a manga's chapter list.
 *
 * Mirrors the library's tri-state filter and reversible sort semantics so
 * controls behave consistently across screens while staying independent.
 */

export type TriFilterState = 'off' | 'include' | 'exclude'
export type ChapterFilterKey = 'downloaded' | 'unread'
export type ChapterFilterState = Record<ChapterFilterKey, TriFilterState>

export type ChapterSortField = 'source' | 'chapterNumber' | 'uploadDate' | 'name'
export type SortDirection = 'asc' | 'desc'

export interface ChapterSortState {
  field: ChapterSortField
  direction: SortDirection
}

/** Whether each row leads with the source's full title or just "Chapter N". */
export type ChapterTitleMode = 'source' | 'chapterNumber'

export interface ChapterDisplaySettings {
  titleMode: ChapterTitleMode
}

export interface ChapterViewState {
  filters: ChapterFilterState
  sort: ChapterSortState
  display: ChapterDisplaySettings
}

export interface ChapterItem {
  id: number
  name: string
  chapterNumber: number
  sourceOrder: number
  uploadDate: string
  isRead: boolean
  isDownloaded: boolean
}

export const DEFAULT_CHAPTER_FILTERS: ChapterFilterState = {
  downloaded: 'off',
  unread: 'off',
}

export const DEFAULT_CHAPTER_SORT: ChapterSortState = {
  field: 'source',
  direction: 'desc',
}

export const DEFAULT_CHAPTER_DISPLAY: ChapterDisplaySettings = {
  titleMode: 'source',
}

export const DEFAULT_CHAPTER_VIEW: ChapterViewState = {
  filters: DEFAULT_CHAPTER_FILTERS,
  sort: DEFAULT_CHAPTER_SORT,
  display: DEFAULT_CHAPTER_DISPLAY,
}

const DEFAULT_SORT_DIRECTION: Record<ChapterSortField, SortDirection> = {
  source: 'desc',
  chapterNumber: 'desc',
  uploadDate: 'desc',
  name: 'asc',
}

const VALID_TRI: ReadonlySet<string> = new Set(['off', 'include', 'exclude'])
const VALID_SORT_FIELDS: ReadonlySet<string> = new Set([
  'source',
  'chapterNumber',
  'uploadDate',
  'name',
])
const VALID_TITLE_MODES: ReadonlySet<string> = new Set(['source', 'chapterNumber'])

/** Clicking once includes, clicking twice excludes, clicking a third time clears. */
export function cycleTriFilter(current: TriFilterState): TriFilterState {
  if (current === 'off') return 'include'
  if (current === 'include') return 'exclude'
  return 'off'
}

export function activeChapterFilterCount(filters: ChapterFilterState): number {
  let count = 0
  if (filters.downloaded !== 'off') count++
  if (filters.unread !== 'off') count++
  return count
}

/** Selecting a new field picks its natural order; clicking the active field flips it. */
export function toggleChapterSort(
  current: ChapterSortState,
  field: ChapterSortField,
): ChapterSortState {
  if (current.field === field) {
    return { field, direction: current.direction === 'asc' ? 'desc' : 'asc' }
  }
  return { field, direction: DEFAULT_SORT_DIRECTION[field] }
}

function matchesTri(value: boolean, state: TriFilterState): boolean {
  if (state === 'off') return true
  return state === 'include' ? value : !value
}

export function filterChapters<T extends ChapterItem>(
  chapters: readonly T[],
  filters: ChapterFilterState,
): T[] {
  if (activeChapterFilterCount(filters) === 0) return [...chapters]
  return chapters.filter(
    (c) =>
      matchesTri(c.isDownloaded, filters.downloaded) && matchesTri(!c.isRead, filters.unread),
  )
}

function parseUploadMs(raw: string): number {
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : 0
}

export function sortChapters<T extends ChapterItem>(
  chapters: readonly T[],
  sort: ChapterSortState,
  locale = 'en',
): T[] {
  const factor = sort.direction === 'asc' ? 1 : -1
  const collator =
    sort.field === 'name'
      ? new Intl.Collator(locale, { numeric: true, sensitivity: 'base' })
      : null

  return [...chapters].sort((a, b) => {
    let diff = 0
    switch (sort.field) {
      case 'source':
        diff = a.sourceOrder - b.sourceOrder
        break
      case 'chapterNumber':
        diff = a.chapterNumber - b.chapterNumber
        break
      case 'uploadDate':
        diff = parseUploadMs(a.uploadDate) - parseUploadMs(b.uploadDate)
        break
      case 'name':
        diff = collator!.compare(a.name, b.name)
        break
    }
    if (diff !== 0) return diff * factor
    // Deterministic fallback by sourceOrder so ties never jitter between renders.
    const orderTie = a.sourceOrder - b.sourceOrder
    return orderTie !== 0 ? orderTie * factor : a.id - b.id
  })
}

export function queryChapters<T extends ChapterItem>(
  chapters: readonly T[],
  options: { filters: ChapterFilterState; sort: ChapterSortState; locale?: string },
): T[] {
  return sortChapters(filterChapters(chapters, options.filters), options.sort, options.locale)
}

export interface ScopedChapterDownloadTargets {
  downloadUnread: number[]
  downloadAll: number[]
  cancelQueued: number[]
  deleteDownloaded: number[]
}

/**
 * Computes bulk download/cancel/delete IDs strictly over the currently visible
 * (filtered and sorted) chapter list so bulk actions always match what the user
 * sees on screen:
 *
 *  - `unread: 'include'` -> `downloadUnread` and `downloadAll` are identical;
 *  - `unread: 'exclude'` -> `downloadUnread` is empty, `downloadAll` targets visible read chapters;
 *  - `downloaded: 'include'` -> both download buckets are empty, `deleteDownloaded` targets visible ones;
 *  - `downloaded: 'exclude'` -> `deleteDownloaded` is empty, download buckets target visible ones.
 */
export function scopedChapterDownloadTargets(
  visibleChapters: readonly Pick<ChapterItem, 'id' | 'isRead' | 'isDownloaded'>[],
  queuedIds: ReadonlySet<number>,
): ScopedChapterDownloadTargets {
  const downloadUnread: number[] = []
  const downloadAll: number[] = []
  const cancelQueued: number[] = []
  const deleteDownloaded: number[] = []

  for (const c of visibleChapters) {
    if (queuedIds.has(c.id)) {
      cancelQueued.push(c.id)
      continue
    }
    if (c.isDownloaded) {
      deleteDownloaded.push(c.id)
      continue
    }
    downloadAll.push(c.id)
    if (!c.isRead) downloadUnread.push(c.id)
  }

  return { downloadUnread, downloadAll, cancelQueued, deleteDownloaded }
}

export function sanitizeChapterViewState(raw: unknown): ChapterViewState {
  if (!raw || typeof raw !== 'object') return DEFAULT_CHAPTER_VIEW
  const obj = raw as Record<string, unknown>

  const rawFilters =
    obj.filters && typeof obj.filters === 'object'
      ? (obj.filters as Record<string, unknown>)
      : {}
  const filters: ChapterFilterState = {
    downloaded:
      typeof rawFilters.downloaded === 'string' && VALID_TRI.has(rawFilters.downloaded)
        ? (rawFilters.downloaded as TriFilterState)
        : DEFAULT_CHAPTER_FILTERS.downloaded,
    unread:
      typeof rawFilters.unread === 'string' && VALID_TRI.has(rawFilters.unread)
        ? (rawFilters.unread as TriFilterState)
        : DEFAULT_CHAPTER_FILTERS.unread,
  }

  const rawSort =
    obj.sort && typeof obj.sort === 'object' ? (obj.sort as Record<string, unknown>) : {}
  const field: ChapterSortField =
    typeof rawSort.field === 'string' && VALID_SORT_FIELDS.has(rawSort.field)
      ? (rawSort.field as ChapterSortField)
      : DEFAULT_CHAPTER_SORT.field
  const direction: SortDirection =
    rawSort.direction === 'asc' || rawSort.direction === 'desc'
      ? rawSort.direction
      : DEFAULT_SORT_DIRECTION[field]

  const rawDisplay =
    obj.display && typeof obj.display === 'object'
      ? (obj.display as Record<string, unknown>)
      : {}
  const titleMode: ChapterTitleMode =
    typeof rawDisplay.titleMode === 'string' && VALID_TITLE_MODES.has(rawDisplay.titleMode)
      ? (rawDisplay.titleMode as ChapterTitleMode)
      : DEFAULT_CHAPTER_DISPLAY.titleMode

  return {
    filters,
    sort: { field, direction },
    display: { titleMode },
  }
}
