/**
 * Pure date-bucketing and per-manga clustering helpers for the Updates feed.
 *
 * Kept free of React and GraphQL imports so Node's test runner can exercise
 * timestamp normalization, day grouping, and batch collapse directly.
 */

const DAY_MS = 86_400_000
/** Small buffer for clock skew / timezone differences on source upload dates. */
const FUTURE_SKEW_MS = DAY_MS * 2
/**
 * Grace window after `manga.inLibraryAt` during which fetched chapters count as
 * part of the initial add or backup restore rather than a later update.
 */
export const INITIAL_IMPORT_MARGIN_MS = 5 * 60 * 1000

export interface UpdateChapterItem {
  id: number
  name: string
  chapterNumber: number
  uploadDate?: string | number | null
  fetchedAt?: string | number | null
  isRead: boolean
  isDownloaded: boolean
  lastPageRead: number
  pageCount: number
  scanlator?: string | null
  manga: {
    id: number
    title: string
    thumbnailUrl?: string | null
    inLibraryAt?: string | number | null
    source?: { displayName: string } | null
  }
}

export type DayBucketKind = 'today' | 'yesterday' | 'date'

export interface UpdateMangaCluster<T extends UpdateChapterItem = UpdateChapterItem> {
  /** Stable React key combining day and manga ID. */
  key: string
  manga: T['manga']
  /** Chapters for this manga on this day, preserving feed order (newest first). */
  chapters: T[]
  /** Release timestamp (epoch ms) of the newest chapter in this cluster. */
  latestMs: number
  unreadCount: number
}

export interface UpdateDayGroup<T extends UpdateChapterItem = UpdateChapterItem> {
  /** Local calendar key (`YYYY-MM-DD`) or `'unknown'` when neither timestamp is usable. */
  dayKey: string
  kind: DayBucketKind
  /** Representative timestamp (epoch ms) for formatting `kind === 'date'` headings. */
  timestampMs: number
  entries: UpdateMangaCluster<T>[]
}

/**
 * Normalizes a Suwayomi timestamp (`LongString` or number) to epoch ms.
 *
 * Suwayomi returns `uploadDate` in epoch milliseconds, whereas `fetchedAt` and
 * `inLibraryAt` are stored in epoch seconds (`< 1e11`).
 */
export function toEpochMillis(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === '') return null
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n) || n <= 0) return null
  return n < 1e11 ? n * 1000 : n
}

/**
 * Returns true when a chapter arrived alongside the title being added to the
 * library (or was already fetched beforehand) rather than in a later update.
 *
 * Mirrors Mihon's Updates filter so newly added titles and restored backups do
 * not flood "Today" with their existing catalog.
 */
export function isInitialImportChapter(
  chapter: Pick<UpdateChapterItem, 'fetchedAt' | 'manga'>,
  marginMs = INITIAL_IMPORT_MARGIN_MS,
): boolean {
  const inLibraryAt = toEpochMillis(chapter.manga.inLibraryAt)
  const fetchedAt = toEpochMillis(chapter.fetchedAt)
  if (inLibraryAt === null || fetchedAt === null) return false
  return fetchedAt <= inLibraryAt + marginMs
}

/**
 * Resolves the effective update timestamp (epoch ms) for an Updates row.
 *
 * Prefers `fetchedAt` so grouping matches the `FETCHED_AT DESC` query order
 * monotonically (newly discovered chapters always land under "Today"), falling
 * back to a plausible `uploadDate` only when `fetchedAt` is absent.
 */
export function chapterUpdateMillis(
  chapter: Pick<UpdateChapterItem, 'uploadDate' | 'fetchedAt'>,
  nowMs = Date.now(),
): number | null {
  const fetched = toEpochMillis(chapter.fetchedAt)
  if (fetched !== null) return fetched
  const upload = toEpochMillis(chapter.uploadDate)
  if (upload !== null && upload <= nowMs + FUTURE_SKEW_MS) return upload
  return null
}

/** Formats an epoch ms timestamp as a local calendar date key (`YYYY-MM-DD`). */
export function localDayKey(ms: number): string {
  const d = new Date(ms)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Classifies a local `YYYY-MM-DD` day key relative to `nowMs`. */
export function classifyDayBucket(dayKey: string, nowMs = Date.now()): DayBucketKind {
  if (dayKey === localDayKey(nowMs)) return 'today'
  const yesterday = new Date(nowMs)
  yesterday.setDate(yesterday.getDate() - 1)
  if (dayKey === localDayKey(yesterday.getTime())) return 'yesterday'
  return 'date'
}

/**
 * Groups chronologically ordered chapters into local calendar day sections,
 * hiding chapters that arrived with the initial library add/import and
 * collapsing multiple chapters from the same manga on the same day into one
 * expandable cluster so batch releases never flood the feed.
 */
export function groupUpdateEntries<T extends UpdateChapterItem>(
  chapters: readonly T[],
  nowMs = Date.now(),
): UpdateDayGroup<T>[] {
  const days: UpdateDayGroup<T>[] = []
  const dayByKey = new Map<string, UpdateDayGroup<T>>()
  const clusterByKey = new Map<string, UpdateMangaCluster<T>>()

  for (const ch of chapters) {
    if (isInitialImportChapter(ch)) continue
    const ms = chapterUpdateMillis(ch, nowMs)
    const dayKey = ms !== null ? localDayKey(ms) : 'unknown'

    let group = dayByKey.get(dayKey)
    if (!group) {
      group = {
        dayKey,
        kind: ms !== null ? classifyDayBucket(dayKey, nowMs) : 'date',
        timestampMs: ms ?? 0,
        entries: [],
      }
      dayByKey.set(dayKey, group)
      days.push(group)
    }

    const clusterKey = `${dayKey}:${ch.manga.id}`
    let cluster = clusterByKey.get(clusterKey)
    if (!cluster) {
      cluster = {
        key: clusterKey,
        manga: ch.manga,
        chapters: [],
        latestMs: ms ?? 0,
        unreadCount: 0,
      }
      clusterByKey.set(clusterKey, cluster)
      group.entries.push(cluster)
    }

    cluster.chapters.push(ch)
    if (!ch.isRead) cluster.unreadCount += 1
    if (ms !== null && ms > cluster.latestMs) cluster.latestMs = ms
  }

  return days
}

export interface UpdateBatchSummary {
  /** Deterministic key over the chapter IDs so the same batch never notifies twice. */
  fingerprint: string
  chapterCount: number
  mangaCount: number
  /** Up to `maxTitles` distinct manga titles in newest-first order. */
  titles: string[]
  /** True when the fetched page was full and more new chapters may sit past it. */
  overflowed: boolean
}

export interface SummarizeNewUpdatesOptions {
  /** Whether the server reported more chapters beyond this page. */
  hasNextPage?: boolean
  maxTitles?: number
}

/**
 * Summarizes chapters newly fetched since `sinceMs` for a finished library
 * update run, skipping initial-import chapters and returning null when nothing
 * new arrived.
 */
export function summarizeNewUpdates(
  chapters: readonly UpdateChapterItem[],
  sinceMs: number,
  options: SummarizeNewUpdatesOptions = {},
): UpdateBatchSummary | null {
  const { hasNextPage = false, maxTitles = 3 } = options
  const seenChapters = new Set<number>()
  const seenManga = new Set<number>()
  const titles: string[] = []
  const ids: number[] = []

  for (const ch of chapters) {
    if (seenChapters.has(ch.id)) continue
    if (isInitialImportChapter(ch)) continue
    const fetchedMs = toEpochMillis(ch.fetchedAt)
    if (fetchedMs === null || fetchedMs < sinceMs) continue

    seenChapters.add(ch.id)
    ids.push(ch.id)
    if (!seenManga.has(ch.manga.id)) {
      seenManga.add(ch.manga.id)
      if (titles.length < maxTitles) titles.push(ch.manga.title)
    }
  }

  if (ids.length === 0) return null
  ids.sort((a, b) => a - b)

  // The query is ordered by FETCHED_AT DESC, so more new chapters can only
  // exist on the next page when the oldest row in this batch is still within
  // the update window.
  const lastRow = chapters[chapters.length - 1]
  const lastFetchedMs = lastRow ? toEpochMillis(lastRow.fetchedAt) : null
  const overflowed = Boolean(hasNextPage && lastFetchedMs !== null && lastFetchedMs >= sinceMs)

  return {
    fingerprint: ids.join(','),
    chapterCount: ids.length,
    mangaCount: seenManga.size,
    titles,
    overflowed,
  }
}

export interface UpdatesFeedPage {
  nodes: readonly unknown[]
  nextOffset: number
  hasNextPage: boolean
}

/**
 * Stops pagination once a bounded scan returns no visible rows so "Load more"
 * does not stay clickable while stepping over older initial-import chapters.
 */
export function nextUpdatesPageParam(lastPage: UpdatesFeedPage): number | undefined {
  return lastPage.hasNextPage && lastPage.nodes.length > 0 ? lastPage.nextOffset : undefined
}
