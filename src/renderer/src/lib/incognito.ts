import { useSyncExternalStore } from 'react'
import {
  DEFAULT_INCOGNITO_STATE,
  clearSourceIncognito,
  isIncognitoForSource,
  sanitizeIncognitoState,
  serializeIncognitoState,
  setGlobalIncognito,
  toggleSourceIncognito,
  type IncognitoState,
} from './incognitoRules'

const KEY = 'kagami.incognito'

function load(): IncognitoState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT_INCOGNITO_STATE
    return sanitizeIncognitoState(JSON.parse(raw))
  } catch {
    return DEFAULT_INCOGNITO_STATE
  }
}

let current = load()
const listeners = new Set<() => void>()

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function commit(next: IncognitoState, persist = false): void {
  if (next === current) return
  current = next
  if (persist) {
    try {
      localStorage.setItem(KEY, JSON.stringify(serializeIncognitoState(current)))
    } catch {
      /* localStorage unavailable; choice still holds for this session */
    }
  }
  for (const listener of listeners) listener()
}

export function getIncognito(): IncognitoState {
  return current
}

export function useIncognito(): IncognitoState {
  return useSyncExternalStore(subscribe, () => current)
}

export function setGlobalIncognitoMode(enabled: boolean): void {
  // Global incognito is session-only and resets to off on every relaunch.
  commit(setGlobalIncognito(current, enabled), false)
}

export function toggleSourceIncognitoMode(sourceId: string): void {
  commit(toggleSourceIncognito(current, sourceId), true)
}

export function clearAllSourceIncognito(): void {
  commit(clearSourceIncognito(current), true)
}

export function isIncognitoActive(sourceId?: string | null): boolean {
  return isIncognitoForSource(current, sourceId)
}
