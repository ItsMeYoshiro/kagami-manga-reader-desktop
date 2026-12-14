/**
 * Pure state helpers for global and persistent per-source incognito mode.
 *
 * Kept free of React and browser globals so Node's test runner can exercise
 * sanitization, source matching, and toggling directly.
 */

export interface IncognitoState {
  /** Session-only toggle that pauses reading progress and tracker sync across all sources. */
  global: boolean
  /**
   * Source IDs with persistent incognito enabled. Survives app restarts and
   * stays active for those sources even when global incognito is off.
   */
  sourceIds: readonly string[]
}

export const DEFAULT_INCOGNITO_STATE: IncognitoState = {
  global: false,
  sourceIds: [],
}

/**
 * Recovers persisted per-source incognito IDs safely from storage.
 *
 * Global incognito always resets to `false` on launch so reading progress
 * cannot quietly stop saving across sessions if forgotten.
 */
export function sanitizeIncognitoState(raw: unknown): IncognitoState {
  if (!raw || typeof raw !== 'object') return DEFAULT_INCOGNITO_STATE
  const obj = raw as Partial<IncognitoState>
  const seen = new Set<string>()
  const sourceIds: string[] = []
  if (Array.isArray(obj.sourceIds)) {
    for (const item of obj.sourceIds) {
      if (typeof item !== 'string') continue
      const id = item.trim()
      if (!id || seen.has(id)) continue
      seen.add(id)
      sourceIds.push(id)
    }
  }
  return { global: false, sourceIds }
}

/** Extracts only the persistent portion (per-source IDs) for storage. */
export function serializeIncognitoState(state: IncognitoState): { sourceIds: string[] } {
  return { sourceIds: [...state.sourceIds] }
}

/** True when tracking should be paused globally or for the given source. */
export function isIncognitoForSource(
  state: IncognitoState,
  sourceId?: string | null,
): boolean {
  if (state.global) return true
  if (!sourceId) return false
  return state.sourceIds.includes(sourceId)
}

export function setGlobalIncognito(state: IncognitoState, global: boolean): IncognitoState {
  if (state.global === global) return state
  return { ...state, global }
}

export function toggleSourceIncognito(state: IncognitoState, sourceId: string): IncognitoState {
  const id = sourceId.trim()
  if (!id) return state
  const exists = state.sourceIds.includes(id)
  return {
    ...state,
    sourceIds: exists
      ? state.sourceIds.filter((s) => s !== id)
      : [...state.sourceIds, id],
  }
}

export function clearSourceIncognito(state: IncognitoState): IncognitoState {
  if (state.sourceIds.length === 0) return state
  return { ...state, sourceIds: [] }
}
