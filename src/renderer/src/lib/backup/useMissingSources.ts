import { useEffect, useMemo } from 'react'
import { useExtensions, useLibrary, useSources } from '@/lib/queries'
import {
  groupMissingSources,
  mergeMissingSources,
  resolveMissingSources,
  type MissingSource,
  type MissingSourceGroup,
  type MissingSourcesSummary,
} from './missingSources'
import { pruneMissingSources, useMissingSourcesStore } from './missingSourcesStore'
import { matchExtensionsBySourceId } from './sourceId'
import type { ExtensionsQuery } from '@/lib/gql/generated/graphql'

type Extension = ExtensionsQuery['extensions']['nodes'][number]

export interface MissingSourcesData {
  ready: boolean
  dismissed: boolean
  summary: MissingSourcesSummary | null
  groups: MissingSourceGroup[]
  /** Best known name per missing sourceId (saved from backup or derived from catalog). */
  namesById: Map<string, string>
  /** Exact uninstalled repository extension matched by Mihon sourceId hash. */
  exactMatchById: Map<string, Extension>
}

/**
 * Reconciles uninstalled library sources against both saved backup names and
 * deterministic Mihon sourceId hashes computed over the extension catalog.
 *
 * The extension catalog query is only enabled when the library actually has an
 * uninstalled source, so libraries with no missing sources pay no extra fetch.
 */
export function useMissingSources(): MissingSourcesData {
  const store = useMissingSourcesStore()
  const sources = useSources()
  const library = useLibrary()
  const items = library.data?.mangas.nodes ?? []

  const installedIds = useMemo(
    () => new Set((sources.data?.sources.nodes ?? []).map((s) => s.id)),
    [sources.data],
  )
  const dismissedIds = useMemo(() => new Set(store.dismissedIds), [store.dismissedIds])

  useEffect(() => {
    if (!sources.isSuccess) return
    pruneMissingSources(installedIds)
  }, [sources.isSuccess, installedIds])

  const missingIds = useMemo(() => {
    const ids = new Set<string>()
    if (!sources.isSuccess) return ids
    for (const m of items) {
      if (
        m.sourceId !== '0' &&
        m.source === null &&
        !installedIds.has(m.sourceId) &&
        !dismissedIds.has(m.sourceId)
      ) {
        ids.add(m.sourceId)
      }
    }
    return ids
  }, [sources.isSuccess, items, installedIds, dismissedIds])

  const extensions = useExtensions(missingIds.size > 0)

  const exactMatchById = useMemo(
    () => matchExtensionsBySourceId(extensions.data?.extensions.nodes ?? [], missingIds),
    [extensions.data, missingIds],
  )

  const mergedKnown = useMemo(() => {
    const derived: MissingSource[] = []
    for (const [id, ext] of exactMatchById) {
      derived.push({ id, name: ext.name })
    }
    // Saved backup names win over catalog guesses when both exist.
    return mergeMissingSources(derived, store.sources)
  }, [exactMatchById, store.sources])

  const namesById = useMemo(
    () => new Map(mergedKnown.map((s) => [s.id, s.name])),
    [mergedKnown],
  )

  const summary = useMemo(
    () =>
      sources.isSuccess
        ? resolveMissingSources(mergedKnown, items, installedIds, dismissedIds)
        : null,
    [sources.isSuccess, mergedKnown, items, installedIds, dismissedIds],
  )

  const groups = useMemo(
    () =>
      sources.isSuccess ? groupMissingSources(mergedKnown, items, installedIds, dismissedIds) : [],
    [sources.isSuccess, mergedKnown, items, installedIds, dismissedIds],
  )

  return {
    ready: sources.isSuccess,
    dismissed: store.dismissed,
    summary,
    groups,
    namesById,
    exactMatchById,
  }
}
