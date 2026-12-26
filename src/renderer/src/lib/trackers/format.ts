/**
 * Pure formatting and parsing helpers for Suwayomi tracker records.
 *
 * Suwayomi represents reading dates as epoch-millisecond strings (`"0"` when
 * unset) and chapter progress as a float so fractional chapters (`12.5`)
 * round-trip without truncation.
 */

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Converts a Suwayomi `LongString` epoch-ms date to `YYYY-MM-DD` (UTC), or `""`. */
export function epochMsToDateInput(raw: string | null | undefined): string {
  if (!raw) return ''
  const ms = Number(raw)
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const d = new Date(ms)
  if (Number.isNaN(d.getTime())) return ''
  const year = String(d.getUTCFullYear()).padStart(4, '0')
  const month = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Converts a `YYYY-MM-DD` date input back into a UTC midnight epoch-ms string (`"0"` if cleared). */
export function dateInputToEpochMs(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return '0'
  const match = ISO_DATE_RE.exec(trimmed)
  if (!match) return '0'
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const ms = Date.UTC(year, month - 1, day)
  if (!Number.isFinite(ms) || ms <= 0) return '0'
  // Reject overflowed calendar dates such as 2026-02-31.
  const check = new Date(ms)
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return '0'
  }
  return String(ms)
}

/** Parses a chapter progress input, accepting integers and decimals (`12.5`). */
export function parseChapterInput(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.')
  if (!trimmed) return null
  const value = Number(trimmed)
  if (!Number.isFinite(value) || value < 0) return null
  return value
}

/** Formats read/total chapter progress cleanly for badges and cards. */
export function formatChapterProgress(lastChapterRead: number, totalChapters: number): string {
  const read = Number.isFinite(lastChapterRead) && lastChapterRead >= 0 ? lastChapterRead : 0
  return totalChapters > 0 ? `${read} / ${totalChapters}` : String(read)
}

const TRACKER_STATUS_KEY = {
  reading: 'tracking.status.reading',
  completed: 'tracking.status.completed',
  complete: 'tracking.status.completed',
  'on hold': 'tracking.status.onHold',
  paused: 'tracking.status.paused',
  dropped: 'tracking.status.dropped',
  'plan to read': 'tracking.status.planToRead',
  planning: 'tracking.status.planToRead',
  rereading: 'tracking.status.rereading',
  're reading': 'tracking.status.rereading',
  repeating: 'tracking.status.rereading',
} as const

export type TrackerStatusKey = (typeof TRACKER_STATUS_KEY)[keyof typeof TRACKER_STATUS_KEY]

/**
 * Maps common English status names returned by Suwayomi trackers to i18n keys.
 * Service-specific labels fall through to `null` so the caller can show the
 * server's own text.
 */
export function trackerStatusKey(name: string | null | undefined): TrackerStatusKey | null {
  if (!name) return null
  const normalized = name.trim().toLowerCase().replace(/[-_\s]+/g, ' ')
  if (!normalized) return null
  return (TRACKER_STATUS_KEY as Record<string, TrackerStatusKey | undefined>)[normalized] ?? null
}
