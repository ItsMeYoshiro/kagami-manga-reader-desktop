/**
 * Pure helpers for tracking backup sources that are not yet installed.
 *
 * Suwayomi only reports missing source names during `validateBackup`; once a
 * backup is restored, the server keeps only each title's numeric `sourceId`
 * with `source: null`. Remembering those `{ id, name }` pairs client-side lets
 * the library name the missing extensions until the user installs them.
 */

export interface MissingSource {
  id: string
  name: string
}

export interface LibrarySourceRef {
  sourceId: string
  source: { id: string } | null
}

export interface NamedMissingSource extends MissingSource {
  titles: number
}

export interface MissingSourcesSummary {
  named: NamedMissingSource[]
  /** Uninstalled sources found in the library without a saved name. */
  unnamedSources: number
  /** Total library titles currently pointing at an uninstalled source. */
  affectedTitles: number
}

export interface MissingSourceEntry {
  id: number
  title: string
}

export interface MissingSourceGroup {
  id: string
  /** Known name from backup validation, or null when imported before names were saved. */
  name: string | null
  entries: MissingSourceEntry[]
}

/** Merges newly reported missing sources into the saved list, keyed by id. */
export function mergeMissingSources(
  existing: readonly MissingSource[],
  incoming: readonly MissingSource[],
): MissingSource[] {
  const byId = new Map<string, MissingSource>()
  for (const s of existing) {
    const id = s.id.trim()
    const name = s.name.trim()
    if (id && name) byId.set(id, { id, name })
  }
  for (const s of incoming) {
    const id = s.id.trim()
    const name = s.name.trim()
    if (id && name) byId.set(id, { id, name })
  }
  return [...byId.values()]
}

/** Drops recorded sources that now appear in the server's installed sources. */
export function pruneInstalledSources(
  recorded: readonly MissingSource[],
  installedIds: ReadonlySet<string>,
): MissingSource[] {
  return recorded.filter((s) => !installedIds.has(s.id))
}

/**
 * Reconciles saved backup source names against the live library and installed
 * sources so the library banner stays accurate as extensions are installed,
 * titles are migrated away, or individual missing sources are dismissed.
 */
export function resolveMissingSources(
  recorded: readonly MissingSource[],
  library: readonly LibrarySourceRef[],
  installedIds: ReadonlySet<string>,
  dismissedIds: ReadonlySet<string> = new Set(),
): MissingSourcesSummary {
  const titlesByMissingId = new Map<string, number>()
  for (const manga of library) {
    // Source id "0" is Suwayomi's built-in local source, never an extension.
    if (manga.sourceId === '0') continue
    if (manga.source !== null || installedIds.has(manga.sourceId)) continue
    if (dismissedIds.has(manga.sourceId)) continue
    titlesByMissingId.set(manga.sourceId, (titlesByMissingId.get(manga.sourceId) ?? 0) + 1)
  }

  const remaining = pruneInstalledSources(recorded, installedIds).filter(
    (s) => !dismissedIds.has(s.id) && (titlesByMissingId.get(s.id) ?? 0) > 0,
  )
  const knownIds = new Set(remaining.map((s) => s.id))
  const named: NamedMissingSource[] = remaining.map((s) => ({
    ...s,
    titles: titlesByMissingId.get(s.id) ?? 0,
  }))

  let unnamedSources = 0
  let affectedTitles = 0
  for (const [id, count] of titlesByMissingId) {
    affectedTitles += count
    if (!knownIds.has(id)) unnamedSources++
  }

  return { named, unnamedSources, affectedTitles }
}

/**
 * Groups library titles whose source is not installed by source id, ordered
 * by the number of affected titles descending so the biggest gaps appear first.
 *
 * Sources with no remaining library titles and manually dismissed sources are
 * omitted so resolved or ignored dead sources do not linger.
 */
export function groupMissingSources(
  recorded: readonly MissingSource[],
  library: readonly (LibrarySourceRef & MissingSourceEntry)[],
  installedIds: ReadonlySet<string>,
  dismissedIds: ReadonlySet<string> = new Set(),
): MissingSourceGroup[] {
  const remaining = pruneInstalledSources(recorded, installedIds).filter(
    (s) => !dismissedIds.has(s.id),
  )
  const namesById = new Map(remaining.map((s) => [s.id, s.name]))
  const groups = new Map<string, MissingSourceGroup>()

  for (const manga of library) {
    if (manga.sourceId === '0') continue
    if (manga.source !== null || installedIds.has(manga.sourceId)) continue
    if (dismissedIds.has(manga.sourceId)) continue
    let group = groups.get(manga.sourceId)
    if (!group) {
      group = { id: manga.sourceId, name: namesById.get(manga.sourceId) ?? null, entries: [] }
      groups.set(manga.sourceId, group)
    }
    group.entries.push({ id: manga.id, title: manga.title })
  }

  return [...groups.values()].sort(
    (a, b) =>
      b.entries.length - a.entries.length ||
      Number(a.name === null) - Number(b.name === null) ||
      (a.name ?? a.id).localeCompare(b.name ?? b.id),
  )
}

const normalizeName = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '')

/**
 * Finds uninstalled extensions whose name matches a missing source name.
 * Exact normalized matches come first so e.g. "Asura Scans" ranks ahead of
 * longer extensions that merely contain the phrase.
 */
export function matchExtensionsForSource<T extends { name: string; isInstalled: boolean }>(
  extensions: readonly T[],
  sourceName: string | null,
): T[] {
  if (!sourceName) return []
  const needle = normalizeName(sourceName)
  if (!needle) return []

  const exact: T[] = []
  const partial: T[] = []
  for (const ext of extensions) {
    if (ext.isInstalled) continue
    const candidate = normalizeName(ext.name)
    if (!candidate) continue
    if (candidate === needle) exact.push(ext)
    else if (candidate.includes(needle) || needle.includes(candidate)) partial.push(ext)
  }
  return [...exact, ...partial]
}
