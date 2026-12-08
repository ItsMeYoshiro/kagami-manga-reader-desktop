import type { QueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { TRACK_PROGRESS_MUTATION } from '@/lib/gql/operations/trackers'
import type { TrackProgressMutation } from '@/lib/gql/generated/graphql'
import { getPreferences } from '@/lib/preferences'

/**
 * Tells Suwayomi to push the manga's highest read chapter to every bound
 * tracker via `trackProgress(mangaId)`.
 *
 * Intentionally fire-and-forget: a temporary outage on a remote tracker must
 * never block turning a page or saving local reading progress.
 */
export function syncTrackProgress(mangaId: number, qc?: QueryClient): void {
  if (!getPreferences().autoSyncTrackers || !Number.isFinite(mangaId)) return
  void request<TrackProgressMutation>(TRACK_PROGRESS_MUTATION, { mangaId })
    .then((res) => {
      if (qc && (res.trackProgress?.trackRecords.length ?? 0) > 0) {
        void qc.invalidateQueries({ queryKey: ['trackRecords', mangaId] })
      }
    })
    .catch(() => {
      /* remote tracker sync is best-effort; local progress is already saved */
    })
}
