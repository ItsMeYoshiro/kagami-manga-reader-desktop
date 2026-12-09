import { useSyncExternalStore } from 'react'
import {
  mergeMissingSources,
  pruneInstalledSources,
  type MissingSource,
} from './missingSources'

export interface MissingSourcesState {
  sources: MissingSource[]
  dismissed: boolean
  dismissedIds: string[]
}

const EMPTY: MissingSourcesState = { sources: [], dismissed: false, dismissedIds: [] }
const KEY = 'kagami.backup.missingSources'

function load(): MissingSourcesState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as Partial<MissingSourcesState>
    const sources = Array.isArray(parsed.sources)
      ? parsed.sources.filter(
          (s): s is MissingSource =>
            typeof s === 'object' &&
            s !== null &&
            typeof s.id === 'string' &&
            typeof s.name === 'string',
        )
      : []
    const dismissedIds = Array.isArray(parsed.dismissedIds)
      ? [...new Set(parsed.dismissedIds.filter((id): id is string => typeof id === 'string' && id.trim() !== ''))]
      : []
    return {
      sources: mergeMissingSources([], sources),
      dismissed: typeof parsed.dismissed === 'boolean' ? parsed.dismissed : false,
      dismissedIds,
    }
  } catch {
    return EMPTY
  }
}

let current = load()
const listeners = new Set<() => void>()

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function commit(next: MissingSourcesState): void {
  current = next
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* not persisted; the warning still holds for this session */
  }
  for (const listener of listeners) listener()
}

/** Saves missing sources reported by a restored backup and re-shows the banner. */
export function recordMissingSources(incoming: readonly MissingSource[]): void {
  if (incoming.length === 0) return
  const incomingIds = new Set(incoming.map((s) => s.id.trim()).filter(Boolean))
  commit({
    sources: mergeMissingSources(current.sources, incoming),
    dismissed: false,
    dismissedIds: current.dismissedIds.filter((id) => !incomingIds.has(id)),
  })
}

/**
 * Saves names discovered while checking a backup file, limited to sources
 * already missing in the current library. Lets users recover dead-source names
 * from an earlier import without running a second restore or reopening a
 * dismissed banner.
 */
export function recordKnownSourceNames(
  incoming: readonly MissingSource[],
  activeMissingIds: ReadonlySet<string>,
): void {
  const relevant = incoming.filter((s) => activeMissingIds.has(s.id))
  if (relevant.length === 0) return
  const merged = mergeMissingSources(current.sources, relevant)
  if (
    merged.length === current.sources.length &&
    merged.every((s, i) => s.id === current.sources[i]?.id && s.name === current.sources[i]?.name)
  ) {
    return
  }
  commit({ ...current, sources: merged })
}

export function dismissMissingSources(): void {
  if (current.dismissed) return
  commit({ ...current, dismissed: true })
}

/** Hides a single missing source from both the Missing tab and the Library banner. */
export function dismissMissingSource(sourceId: string): void {
  const id = sourceId.trim()
  if (!id || current.dismissedIds.includes(id)) return
  commit({ ...current, dismissedIds: [...current.dismissedIds, id] })
}

/** Removes sources whose extensions have since been installed. */
export function pruneMissingSources(installedIds: ReadonlySet<string>): void {
  const remaining = pruneInstalledSources(current.sources, installedIds)
  const dismissedIds = current.dismissedIds.filter((id) => !installedIds.has(id))
  if (
    remaining.length === current.sources.length &&
    dismissedIds.length === current.dismissedIds.length
  ) {
    return
  }
  commit({
    sources: remaining,
    dismissed: remaining.length === 0 ? false : current.dismissed,
    dismissedIds,
  })
}

export function useMissingSourcesStore(): MissingSourcesState {
  return useSyncExternalStore(subscribe, () => current)
}
