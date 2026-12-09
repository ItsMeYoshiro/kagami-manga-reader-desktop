import { CoverCard, type MangaCard } from '@/components/MangaGrid'
import { Chip } from '@/components/ui'
import { useLanguage } from '@/lib/i18n'
import type { LibraryDisplaySettings } from '@/lib/library/controls'
import type { ShelfSummary } from '@/lib/library/shelves'

/**
 * One category rendered as a horizontal shelf in the library's stacked folder
 * view, mirroring SourceRow on Browse.
 */
export function CategoryRow({
  name,
  items,
  summary,
  display,
  sourceNames,
  onOpen,
}: {
  name: string
  items: MangaCard[]
  summary: ShelfSummary
  display?: LibraryDisplaySettings
  /** Optional map of sourceId -> name for uninstalled backup sources. */
  sourceNames?: ReadonlyMap<string, string>
  /** Opens this folder in the full grid view; omitted for Uncategorized. */
  onOpen?: () => void
}): React.ReactNode {
  const { t, tp } = useLanguage()

  return (
    <section className="border-b border-line/40 px-6 py-4 last:border-0">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 className="min-w-0 truncate font-display text-[15px] text-txt" title={name}>
          {name}
        </h2>

        <span className="tnum shrink-0 text-xs text-txt3">
          {tp('library.count', summary.titles)}
          {summary.chapters > 0 ? ` · ${tp('manga.chapters', summary.chapters)}` : ''}
        </span>

        {summary.unread > 0 ? (
          <Chip tone="accent">{tp('library.unread', summary.unread)}</Chip>
        ) : null}

        <div className="flex-1" />

        {onOpen && items.length > 0 ? (
          <button
            onClick={onOpen}
            className="shrink-0 rounded-full px-3 py-1 text-xs font-medium text-txt2 transition hover:bg-raised2 hover:text-accent"
          >
            {t('categories.openFolder')}
          </button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <p className="mt-2 text-xs text-txt3">{t('categories.empty.title')}</p>
      ) : (
        <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
          {items.map((m) => (
            <div key={m.id} className="w-[150px] shrink-0">
              <CoverCard
                manga={m}
                display={display}
                missingSourceName={
                  m.source === null && m.sourceId ? sourceNames?.get(m.sourceId) : undefined
                }
              />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
