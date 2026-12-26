import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { assetUrl } from '@/lib/gql/client'
import { EmptyState } from '@/components/ui'
import { AlertIcon, LibraryIcon } from '@/components/ui/Icons'
import { useT } from '@/lib/i18n'
import { DEFAULT_DISPLAY, type LibraryDisplaySettings } from '@/lib/library/controls'

/**
 * The least a card needs. The extra fields are optional because the same grid
 * serves the library (which knows about progress) and search results (which
 * only know id, title and cover).
 */
export type MangaCard = {
  id: number
  title: string
  thumbnailUrl?: string | null
  sourceId?: string
  inLibrary?: boolean
  unreadCount?: number
  downloadCount?: number
  source?: { id?: string; displayName?: string | null; lang?: string | null } | null
  chapters?: { totalCount: number }
}

export function MangaGrid({
  items,
  display = DEFAULT_DISPLAY,
  sourceNames,
}: {
  items: MangaCard[]
  display?: LibraryDisplaySettings
  /** Optional map of sourceId -> name for uninstalled backup sources. */
  sourceNames?: ReadonlyMap<string, string>
}): React.ReactNode {
  const t = useT()
  if (items.length === 0) {
    return <EmptyState title={t('grid.empty')} />
  }

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(164px,1fr))] gap-3.5 p-6">
      {items.map((m) => (
        <CoverCard
          key={m.id}
          manga={m}
          display={display}
          missingSourceName={
            m.source === null && m.sourceId ? sourceNames?.get(m.sourceId) : undefined
          }
        />
      ))}
    </div>
  )
}

export function CoverCard({
  manga: m,
  display = DEFAULT_DISPLAY,
  missingSourceName,
}: {
  manga: MangaCard
  display?: LibraryDisplaySettings
  missingSourceName?: string
}): React.ReactNode {
  const navigate = useNavigate()
  const t = useT()
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
  }, [m.thumbnailUrl])

  const total = m.chapters?.totalCount ?? 0
  const unread = m.unreadCount ?? 0
  const read = total - unread
  const progress = total > 0 && read > 0 ? read / total : 0
  const missingSource = m.source === null && m.sourceId !== undefined && m.sourceId !== '0'
  const langCode = display.showLanguage && m.source?.lang ? m.source.lang.toUpperCase() : null
  const missingLabel = missingSource ? missingSourceName ?? t('grid.missingSource') : null
  const sourceName = display.showSource
    ? (missingLabel ?? m.source?.displayName ?? null)
    : null
  const showMissingIcon = missingSource && !sourceName
  const tooltipSource = missingLabel ?? m.source?.displayName ?? null
  const showImage = Boolean(m.thumbnailUrl) && !imgFailed

  return (
    <button
      onClick={() => navigate(`/manga/${m.id}`)}
      className="group block w-full text-start"
      title={tooltipSource ? `${m.title} · ${tooltipSource}` : m.title}
    >
      <div className="relative aspect-2/3 overflow-hidden rounded-card bg-raised ring-1 ring-white/8 transition duration-200 group-hover:-translate-y-0.5 group-hover:ring-accent group-focus-visible:ring-accent">
        {showImage ? (
          <img
            src={assetUrl(m.thumbnailUrl)}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          /* When a source is not installed, Suwayomi cannot proxy its cover
             and returns an error. Draw a quiet surface instead of the
             browser's broken-image icon. */
          <div className="grid h-full w-full place-items-center bg-gradient-to-b from-raised2/60 to-raised text-txt3/40">
            <LibraryIcon className="h-9 w-9" />
          </div>
        )}

        {display.mode === 'overlay' ? (
          /* Darkens the foot of the cover just enough for the title to stay
             legible over any artwork, without becoming a solid band. */
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/92 via-black/50 to-transparent" />
        ) : null}

        {display.showProgressBar && total > 0 ? (
          /* The fore-edge. Manga is bound right to left, so the spine is on the
             right and the cut edge — the one that shows how much of a physical
             volume has gone by — is on the left.
             The track shows even at 0%, because it is what gives the fill a
             scale to mean anything against. */
          <div
            className="pointer-events-none absolute inset-y-0 start-0 w-1 bg-black/60"
            title={t('grid.progress', { read, total })}
          >
            <div
              className="absolute inset-x-0 bottom-0 bg-accent"
              style={{ height: `${Math.min(100, Math.max(0, progress) * 100)}%` }}
            />
          </div>
        ) : null}

        {langCode || sourceName || showMissingIcon ? (
          <div className="pointer-events-none absolute top-2 start-2.5 flex max-w-[65%] flex-col items-start gap-1">
            {langCode ? (
              <span className="rounded-full bg-black/70 px-1.5 py-px text-[10px] leading-4 font-medium text-txt">
                {langCode}
              </span>
            ) : null}
            {sourceName ? (
              <span
                className={`max-w-full truncate rounded-full px-1.5 py-px text-[10px] leading-4 font-medium ${
                  missingSource ? 'bg-black/75 text-warn' : 'bg-black/70 text-txt2'
                }`}
              >
                {sourceName}
              </span>
            ) : showMissingIcon ? (
              <span
                role="img"
                aria-label={missingLabel ?? undefined}
                className="grid h-5 w-5 place-items-center rounded-full bg-black/75 text-warn"
              >
                <AlertIcon className="h-3.5 w-3.5" />
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="absolute top-2 end-2 flex flex-col items-end gap-1">
          {display.showTotalChaptersBadge && total > 0 ? (
            <span className="tnum rounded-full bg-black/70 px-1.5 py-px text-[11px] leading-4 font-medium text-txt2">
              {t('grid.totalChapters', { n: total })}
            </span>
          ) : null}
          {display.showUnreadBadge && unread > 0 ? (
            <span className="tnum rounded-full bg-accent px-1.5 py-px text-[11px] leading-4 font-semibold text-accent-ink">
              {unread}
            </span>
          ) : null}
          {display.showDownloadedBadge && m.downloadCount ? (
            <span className="tnum rounded-full bg-black/70 px-1.5 py-px text-[11px] leading-4 font-medium text-txt">
              ↓{m.downloadCount}
            </span>
          ) : null}
          {m.inLibrary ? (
            <span className="rounded-full bg-accent/90 px-1.5 py-px text-[10px] leading-4 font-medium text-accent-ink">
              {t('grid.inLibrary')}
            </span>
          ) : null}
        </div>

        {display.mode === 'overlay' ? (
          <p
            className="absolute inset-x-2.5 bottom-2 line-clamp-2 font-display text-[12.5px] leading-tight font-medium text-white"
            style={{ textShadow: '0 1px 3px rgba(0,0,0,.85)' }}
          >
            {m.title}
          </p>
        ) : null}
      </div>

      {display.mode === 'comfortable' ? (
        <p className="mt-1.5 line-clamp-2 font-display text-[12.5px] leading-snug font-medium text-txt transition group-hover:text-accent">
          {m.title}
        </p>
      ) : null}
    </button>
  )
}
