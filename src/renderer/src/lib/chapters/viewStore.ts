import { useSyncExternalStore } from 'react'
import {
  DEFAULT_CHAPTER_FILTERS,
  DEFAULT_CHAPTER_VIEW,
  cycleTriFilter,
  sanitizeChapterViewState,
  toggleChapterSort,
  type ChapterDisplaySettings,
  type ChapterFilterKey,
  type ChapterSortField,
  type ChapterViewState,
} from '@/lib/chapters/controls'

const KEY = 'kagami.chapters.view'

function load(): ChapterViewState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT_CHAPTER_VIEW
    return sanitizeChapterViewState(JSON.parse(raw))
  } catch {
    return DEFAULT_CHAPTER_VIEW
  }
}

let current: ChapterViewState = load()
const listeners = new Set<() => void>()

function commit(next: ChapterViewState): void {
  current = next
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* keep session state even if storage is unavailable */
  }
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useChapterView(): ChapterViewState {
  return useSyncExternalStore(subscribe, () => current)
}

export function cycleChapterFilter(key: ChapterFilterKey): void {
  commit({
    ...current,
    filters: { ...current.filters, [key]: cycleTriFilter(current.filters[key]) },
  })
}

export function resetChapterFilters(): void {
  commit({ ...current, filters: DEFAULT_CHAPTER_FILTERS })
}

export function selectChapterSort(field: ChapterSortField): void {
  commit({ ...current, sort: toggleChapterSort(current.sort, field) })
}

export function setChapterDisplay(patch: Partial<ChapterDisplaySettings>): void {
  commit({ ...current, display: { ...current.display, ...patch } })
}
