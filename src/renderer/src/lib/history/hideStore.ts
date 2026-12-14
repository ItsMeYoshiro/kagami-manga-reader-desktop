import { useSyncExternalStore } from 'react'
import {
  DEFAULT_HISTORY_HIDE,
  clearHistoryBefore,
  hideHistoryEntry,
  sanitizeHistoryHide,
  type HistoryHideState,
} from './entries'

const KEY = 'kagami.history.hidden'

function load(): HistoryHideState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT_HISTORY_HIDE
    return sanitizeHistoryHide(JSON.parse(raw))
  } catch {
    return DEFAULT_HISTORY_HIDE
  }
}

let current = load()
const listeners = new Set<() => void>()

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function commit(next: HistoryHideState): void {
  if (next === current) return
  current = next
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* localStorage unavailable; hide rules still apply for this session */
  }
  for (const listener of listeners) listener()
}

export function useHistoryHide(): HistoryHideState {
  return useSyncExternalStore(subscribe, () => current)
}

export function hideChapterFromHistory(chapterId: number, lastReadMs: number): void {
  commit(hideHistoryEntry(current, chapterId, lastReadMs))
}

export function clearAllHistory(latestShownMs = 0): void {
  // Floor Date.now() to whole seconds so a chapter opened in the very next
  // second (Suwayomi stores lastReadAt in epoch seconds) reappears immediately.
  const nowSecMs = Math.floor(Date.now() / 1000) * 1000
  const cutoff = Math.max(latestShownMs, nowSecMs)
  commit(clearHistoryBefore(current, cutoff))
}
