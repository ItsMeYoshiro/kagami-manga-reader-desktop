import { useSyncExternalStore } from 'react'
import {
  DEFAULT_FILTERS,
  DEFAULT_LIBRARY_VIEW,
  cycleTriState,
  sanitizeLibraryViewState,
  toggleSort,
  type LibraryDisplaySettings,
  type LibraryFilterKey,
  type LibraryViewState,
  type SortField,
} from './controls'

const KEY = 'kagami.library.view'

function load(): LibraryViewState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT_LIBRARY_VIEW
    return sanitizeLibraryViewState(JSON.parse(raw))
  } catch {
    return DEFAULT_LIBRARY_VIEW
  }
}

let current = load()
const listeners = new Set<() => void>()

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function commit(next: LibraryViewState): void {
  current = next
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* preference not persisted; still applies for this session */
  }
  for (const listener of listeners) listener()
}

export function cycleLibraryFilter(key: LibraryFilterKey): void {
  commit({
    ...current,
    filters: {
      ...current.filters,
      [key]: cycleTriState(current.filters[key]),
    },
  })
}

export function resetLibraryFilters(): void {
  commit({ ...current, filters: DEFAULT_FILTERS })
}

export function selectLibrarySort(field: SortField): void {
  commit({ ...current, sort: toggleSort(current.sort, field) })
}

export function patchLibraryDisplay(patch: Partial<LibraryDisplaySettings>): void {
  commit({ ...current, display: { ...current.display, ...patch } })
}

export function useLibraryView(): LibraryViewState {
  return useSyncExternalStore(subscribe, () => current)
}
