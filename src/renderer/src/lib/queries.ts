import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { LIBRARY_QUERY } from '@/lib/gql/operations/library'
import { SOURCES_QUERY } from '@/lib/gql/operations/sources'
import { CATEGORIES_QUERY } from '@/lib/gql/operations/categories'
import { EXTENSIONS_QUERY } from '@/lib/gql/operations/extensions'
import { TRACKERS_QUERY } from '@/lib/gql/operations/trackers'
import type {
  CategoriesQuery,
  ExtensionsQuery,
  LibraryQuery,
  SourcesQuery,
  TrackersQuery,
} from '@/lib/gql/generated/graphql'

/**
 * The queries more than one screen reads.
 *
 * Each call site used to spell out its own key and document. That worked only
 * because all five copies happened to agree: two screens sharing a key but not
 * a document would collide in the cache, and two sharing a document but not a
 * key would quietly fetch the same thing twice. Naming them once makes the
 * agreement structural instead of coincidental.
 */

/** The whole library. The rail's unread counter reads this same entry. */
export function useLibrary(): UseQueryResult<LibraryQuery> {
  return useQuery({
    queryKey: ['library'],
    queryFn: () => request<LibraryQuery>(LIBRARY_QUERY),
  })
}

/**
 * The user's categories in their own order, without the built-in default
 * bucket (see the note on CATEGORIES_QUERY).
 *
 * Also hidden while empty: an ordinary category bearing the built-in one's
 * name. Suwayomi's backups carry the built-in "Default", and the first
 * restore recreates it as a normal category, which would then sit on every
 * title as a chip nobody made. It is hidden, not deleted -- someone may have
 * named a category that on purpose -- and shows up once it holds a title.
 */
export function useCategories(): UseQueryResult<CategoriesQuery['categories']['nodes']> {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => request<CategoriesQuery>(CATEGORIES_QUERY),
    select: (data) => {
      const builtIn = data.categories.nodes.find((c) => c.default)?.name
      return data.categories.nodes
        .filter((c) => !c.default)
        .filter((c) => !(c.name === builtIn && c.mangas.totalCount === 0))
        .sort((a, b) => a.order - b.order)
    },
  })
}

/** Every source the installed extensions provide. */
export function useSources(): UseQueryResult<SourcesQuery> {
  return useQuery({
    queryKey: ['sources'],
    queryFn: () => request<SourcesQuery>(SOURCES_QUERY),
  })
}

/** Every tracker the connected Suwayomi server provides. */
export function useTrackers(): UseQueryResult<TrackersQuery['trackers']['nodes']> {
  return useQuery({
    queryKey: ['trackers'],
    queryFn: () => request<TrackersQuery>(TRACKERS_QUERY),
    select: (data) => data.trackers.nodes,
  })
}

/** Extension catalog from the registered repositories. */
export function useExtensions(enabled = true): UseQueryResult<ExtensionsQuery> {
  return useQuery({
    queryKey: ['extensions'],
    queryFn: () => request<ExtensionsQuery>(EXTENSIONS_QUERY),
    enabled,
  })
}
