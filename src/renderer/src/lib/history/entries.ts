/**
 * Pure filtering, local-hide, and day-grouping helpers for server-backed
 * Reading History.
 *
 * Kept free of React and browser globals so Node's test runner can verify
 * timestamp normalization, local hide/clear rules, search, and day bucketing
 * directly.
 */

export interface HistoryChapterItem {
  id: number
  name: string
  chapterNumber: number
  lastReadAt: string
  lastPageRead: number
  pageCount: number
  isRead: boolean
  manga: {
    id: number
    title: string
    thumbnailUrl?: string | null
    source?: { displayName: string } | null
  }
}

export interface HistoryHideState {
  /**
   * Epoch ms cutoff set by "Clear history". Chapters whose `lastReadAt` is at
   * or before this timestamp stay hidden without touching server progress.
   */
  clearedBeforeMs: number
  /**
   * Per-chapter `lastReadAt` (epoch ms) at the moment the user removed that
   * row. Reopening the chapter later writes a newer `lastReadAt` on the server,
   * so it reappears naturally.
   */
  hiddenByChapter: Record<number, number>
}

export const DEFAULT_HISTORY_HIDE: HistoryHideState = {
  clearedBeforeMs: 0,
  hiddenByChapter: {},
}

export type HistoryDayKind = 'today' | 'yesterday' | 'date'

export interface HistoryDayGroup<T extends HistoryChapterItem = HistoryChapterItem> {
  dayKey: string
  kind: HistoryDayKind
  timestampMs: number
  entries: T[]
}

/** Normalizes a Suwayomi timestamp (epoch seconds or ms) to epoch ms. */
export function toEpochMillis(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === '') return null
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n) || n <= 0) return null
  return n < 1e11 ? n * 1000 : n
}

/** Recovers safely from missing, malformed, or hand-edited hide payloads. */
export function sanitizeHistoryHide(raw: unknown): HistoryHideState {
  if (!raw || typeof raw !== 'object') return DEFAULT_HISTORY_HIDE
  const obj = raw as Partial<HistoryHideState>
  const clearedBeforeMs =
    typeof obj.clearedBeforeMs === 'number' &&
    Number.isFinite(obj.clearedBeforeMs) &&
    obj.clearedBeforeMs > 0
      ? obj.clearedBeforeMs
      : 0
  const hiddenByChapter: Record<number, number> = {}
  if (obj.hiddenByChapter && typeof obj.hiddenByChapter === 'object') {
    for (const [key, value] of Object.entries(obj.hiddenByChapter)) {
      const id = Number(key)
      if (!Number.isInteger(id) || id <= 0) continue
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= clearedBeforeMs) {
        continue
      }
      hiddenByChapter[id] = value
    }
  }
  return { clearedBeforeMs, hiddenByChapter }
}

/** Converts `clearedBeforeMs` into the epoch-second `after` cursor for Suwayomi. */
export function historyAfterCursor(clearedBeforeMs: number): string {
  if (!Number.isFinite(clearedBeforeMs) || clearedBeforeMs <= 0) return '0'
  return String(Math.floor(clearedBeforeMs / 1000))
}

/** True when a server chapter should be hidden by local remove/clear rules. */
export function isHistoryEntryHidden(
  entry: Pick<HistoryChapterItem, 'id' | 'lastReadAt'>,
  hide: HistoryHideState,
): boolean {
  const readMs = toEpochMillis(entry.lastReadAt)
  if (readMs === null) return true
  if (hide.clearedBeforeMs > 0 && readMs <= hide.clearedBeforeMs) return true
  const hiddenAt = hide.hiddenByChapter[entry.id]
  if (hiddenAt !== undefined && readMs <= hiddenAt) return true
  return false
}

export function hideHistoryEntry(
  hide: HistoryHideState,
  chapterId: number,
  lastReadMs: number,
): HistoryHideState {
  if (!Number.isInteger(chapterId) || chapterId <= 0 || !Number.isFinite(lastReadMs) || lastReadMs <= 0) {
    return hide
  }
  const existing = hide.hiddenByChapter[chapterId] ?? 0
  if (existing >= lastReadMs || lastReadMs <= hide.clearedBeforeMs) return hide
  return {
    ...hide,
    hiddenByChapter: { ...hide.hiddenByChapter, [chapterId]: lastReadMs },
  }
}

export function clearHistoryBefore(hide: HistoryHideState, cutoffMs: number): HistoryHideState {
  if (!Number.isFinite(cutoffMs) || cutoffMs <= 0) return hide
  const nextCutoff = Math.max(hide.clearedBeforeMs, cutoffMs)
  const nextHidden: Record<number, number> = {}
  for (const [key, value] of Object.entries(hide.hiddenByChapter)) {
    if (value > nextCutoff) nextHidden[Number(key)] = value
  }
  return { clearedBeforeMs: nextCutoff, hiddenByChapter: nextHidden }
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function filterHistoryEntries<T extends HistoryChapterItem>(
  entries: readonly T[],
  query: string,
): T[] {
  const q = normalize(query.trim())
  if (!q) return [...entries]
  return entries.filter(
    (e) => normalize(e.manga.title).includes(q) || normalize(e.name).includes(q),
  )
}

export function localDayKey(ms: number): string {
  const d = new Date(ms)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function classifyDayBucket(dayKey: string, nowMs = Date.now()): HistoryDayKind {
  if (dayKey === localDayKey(nowMs)) return 'today'
  const yesterday = new Date(nowMs)
  yesterday.setDate(yesterday.getDate() - 1)
  if (dayKey === localDayKey(yesterday.getTime())) return 'yesterday'
  return 'date'
}

export function groupHistoryByDay<T extends HistoryChapterItem>(
  entries: readonly T[],
  nowMs = Date.now(),
): HistoryDayGroup<T>[] {
  const days: HistoryDayGroup<T>[] = []
  const byKey = new Map<string, HistoryDayGroup<T>>()

  for (const entry of entries) {
    const ms = toEpochMillis(entry.lastReadAt)
    if (ms === null) continue
    const dayKey = localDayKey(ms)
    let group = byKey.get(dayKey)
    if (!group) {
      group = {
        dayKey,
        kind: classifyDayBucket(dayKey, nowMs),
        timestampMs: ms,
        entries: [],
      }
      byKey.set(dayKey, group)
      days.push(group)
    }
    group.entries.push(entry)
  }

  return days
}
