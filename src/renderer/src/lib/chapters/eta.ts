/**
 * Estimates when the next chapter of an ongoing series is likely to drop,
 * based on the median cadence of its recent chapter upload dates.
 *
 * Returns `null` whenever there isn't enough consistent signal (non-ongoing
 * titles, fewer than 3 distinct release dates, or a series that has gone quiet
 * well past its usual cadence) so the UI stays quiet rather than guessing.
 */

const DAY_MS = 86_400_000
const MIN_GAP_DAYS = 1
const MAX_GAP_DAYS = 120
const MAX_OVERDUE_DAYS = 4
const MAX_SAMPLE_RELEASES = 10

export interface NextChapterEta {
  /** Estimated epoch ms of the next release. */
  expectedAt: number
  /** Whole days from `now` until `expectedAt` (0 or slightly negative means due soon). */
  daysUntil: number
  /** Median interval in days between recent drops. */
  cadenceDays: number
}

function parseTimestamp(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === '') return null
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n) || n <= 0) return null
  // Suwayomi sends epoch ms as LongString; normalize seconds just in case.
  return n < 1e11 ? n * 1000 : n
}

export function estimateNextChapter(
  chapters: readonly { uploadDate?: string | number | null }[],
  status: string | null | undefined,
  now = Date.now(),
): NextChapterEta | null {
  if (status !== 'ONGOING') return null

  const timestamps = chapters
    .map((c) => parseTimestamp(c.uploadDate))
    .filter((t): t is number => t !== null && t <= now + DAY_MS)
    .sort((a, b) => b - a)

  if (timestamps.length < 3) return null

  // Collapse same-day bulk drops into one release date so mass uploads do not
  // skew the cadence toward 0 days.
  const distinctDrops: number[] = []
  for (const ts of timestamps) {
    const prev = distinctDrops[distinctDrops.length - 1]
    if (prev === undefined || prev - ts >= DAY_MS * 0.5) {
      distinctDrops.push(ts)
      if (distinctDrops.length >= MAX_SAMPLE_RELEASES) break
    }
  }

  if (distinctDrops.length < 3) return null

  const gaps: number[] = []
  for (let i = 0; i < distinctDrops.length - 1; i++) {
    const days = (distinctDrops[i] - distinctDrops[i + 1]) / DAY_MS
    if (days >= MIN_GAP_DAYS && days <= MAX_GAP_DAYS) {
      gaps.push(days)
    }
  }

  if (gaps.length < 2) return null

  gaps.sort((a, b) => a - b)
  const mid = Math.floor(gaps.length / 2)
  const median = gaps.length % 2 === 1 ? gaps[mid] : (gaps[mid - 1] + gaps[mid]) / 2
  const cadenceDays = Math.max(1, Math.round(median))

  const latest = distinctDrops[0]
  const expectedAt = latest + cadenceDays * DAY_MS
  const daysUntil = Math.round((expectedAt - now) / DAY_MS)

  // Keep "due soon" only for a short grace window past the expected date
  // (~1 day for daily/weekly, up to 4 days for monthly) and stay quiet once
  // a series is meaningfully overdue or stalled.
  const maxOverdueDays = Math.min(MAX_OVERDUE_DAYS, Math.max(1, Math.round(cadenceDays / 5)))
  if (daysUntil < -maxOverdueDays) return null

  return { expectedAt, daysUntil, cadenceDays }
}
