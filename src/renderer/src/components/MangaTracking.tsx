import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { MANGA_TRACK_RECORDS_QUERY } from '@/lib/gql/operations/trackers'
import type { MangaTrackRecordsQuery } from '@/lib/gql/generated/graphql'
import { useTrackers } from '@/lib/queries'
import { formatChapterProgress } from '@/lib/trackers/format'
import { TrackDialog } from '@/components/TrackDialog'
import { TrackerIcon } from '@/components/TrackerIcon'
import { useT } from '@/lib/i18n'

/**
 * Compact tracking row on MangaDetail, matching MangaCategories' visual rhythm:
 * shows bound tracker chips with chapter progress and opens TrackDialog to edit
 * or bind services.
 */
export function MangaTracking({
  mangaId,
  mangaTitle,
}: {
  mangaId: number
  mangaTitle: string
}): React.ReactNode {
  const t = useT()
  const [open, setOpen] = useState(false)
  const trackers = useTrackers()
  const recordsQuery = useQuery({
    queryKey: ['trackRecords', mangaId],
    queryFn: () => request<MangaTrackRecordsQuery>(MANGA_TRACK_RECORDS_QUERY, { mangaId }),
    enabled: Number.isFinite(mangaId),
  })

  const byId = new Map((trackers.data ?? []).map((tr) => [tr.id, tr]))
  const records = recordsQuery.data?.trackRecords.nodes ?? []

  return (
    <>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="me-1 text-xs text-txt3">{t('tracking.title')}</span>

        {records.map((record) => {
          const tracker = byId.get(record.trackerId)
          return (
            <button
              key={record.id}
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-raised2 px-3 py-1 text-xs font-medium text-txt transition hover:bg-line"
            >
              <TrackerIcon
                icon={tracker?.icon}
                name={tracker?.name ?? `#${record.trackerId}`}
                className="h-3.5 w-3.5 rounded-xs text-[8px]"
              />
              <span>{tracker?.name ?? `#${record.trackerId}`}</span>
              <span className="tnum text-txt2">
                · {formatChapterProgress(record.lastChapterRead, record.totalChapters)}
              </span>
            </button>
          )
        })}

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-full px-3 py-1 text-xs text-txt3 ring-1 ring-inset ring-line transition hover:bg-raised2 hover:text-txt"
        >
          {records.length > 0 ? t('tracking.manage') : t('tracking.add')}
        </button>
      </div>

      <TrackDialog
        open={open}
        onClose={() => setOpen(false)}
        mangaId={mangaId}
        mangaTitle={mangaTitle}
      />
    </>
  )
}
