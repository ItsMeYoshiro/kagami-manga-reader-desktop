import { useEffect, useState } from 'react'
import {
  activeChapterFilterCount,
  type ChapterFilterKey,
  type ChapterFilterState,
  type ChapterSortField,
  type ChapterTitleMode,
  type TriFilterState,
} from '@/lib/chapters/controls'
import {
  selectChapterSort,
  setChapterDisplay,
  useChapterView,
} from '@/lib/chapters/viewStore'
import { FilterIcon } from '@/components/ui/Icons'
import { useT, type Key } from '@/lib/i18n'

const FILTER_LABELS: Record<ChapterFilterKey, Key> = {
  downloaded: 'chapters.filter.downloaded',
  unread: 'chapters.filter.unread',
  bookmarked: 'chapters.filter.bookmarked',
}

const SORT_LABELS: Record<ChapterSortField, Key> = {
  source: 'chapters.sort.source',
  chapterNumber: 'chapters.sort.chapterNumber',
  uploadDate: 'chapters.sort.uploadDate',
  name: 'chapters.sort.name',
}

const TITLE_MODE_LABELS: Record<ChapterTitleMode, Key> = {
  source: 'chapters.display.source',
  chapterNumber: 'chapters.display.chapterNumber',
}

const FILTER_KEYS: readonly ChapterFilterKey[] = ['downloaded', 'unread', 'bookmarked']
const SORT_FIELDS: readonly ChapterSortField[] = ['source', 'chapterNumber', 'uploadDate', 'name']
const TITLE_MODES: readonly ChapterTitleMode[] = ['source', 'chapterNumber']

function triBoxClass(state: TriFilterState): string {
  if (state === 'include') return 'bg-accent text-accent-ink'
  if (state === 'exclude') return 'bg-danger/20 text-danger ring-1 ring-inset ring-danger/60'
  return 'ring-1 ring-inset ring-line'
}

function triGlyph(state: TriFilterState): string {
  if (state === 'include') return '✓'
  if (state === 'exclude') return '✕'
  return ''
}

/**
 * Unified Filter, Sort, and Display popover for a title's chapter list.
 *
 * Keeps all three controls behind one compact trigger in the chapter header so
 * the list stays uncluttered even alongside bulk download controls.
 */
export function ChapterViewMenu({
  filters,
  onToggleFilter,
  onResetFilters,
}: {
  filters: ChapterFilterState
  onToggleFilter: (key: ChapterFilterKey) => void
  onResetFilters: () => void
}): React.ReactNode {
  const t = useT()
  const { sort, display } = useChapterView()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const activeFilters = activeChapterFilterCount(filters)
  const customized =
    activeFilters > 0 ||
    sort.field !== 'source' ||
    sort.direction !== 'desc' ||
    display.titleMode !== 'source'

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
          open || customized
            ? 'bg-raised2 text-txt ring-1 ring-inset ring-accent/50'
            : 'text-txt2 ring-1 ring-inset ring-line hover:bg-raised2 hover:text-txt'
        }`}
      >
        <FilterIcon className="h-4 w-4" />
        <span>{t('chapters.controls.button')}</span>
        {activeFilters > 0 ? (
          <span className="tnum rounded-full bg-accent px-1.5 text-[10px] leading-4 font-semibold text-accent-ink">
            {activeFilters}
          </span>
        ) : null}
      </button>

      {open ? (
        <>
          <button
            type="button"
            aria-label={t('filters.close')}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />
          <div
            role="dialog"
            aria-label={t('chapters.controls.button')}
            className="absolute end-0 top-full z-50 mt-2 w-72 space-y-3 rounded-panel bg-raised p-3 text-xs shadow-2xl shadow-black/60 ring-1 ring-line"
          >
            {/* --- Filter -------------------------------------------------- */}
            <section className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-medium text-txt3">
                  {t('chapters.controls.filter')}
                </span>
                {activeFilters > 0 ? (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="text-[11px] font-medium text-accent hover:underline"
                  >
                    {t('chapters.controls.clearFilters')}
                  </button>
                ) : null}
              </div>
              {FILTER_KEYS.map((key) => {
                const state = filters[key]
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onToggleFilter(key)}
                    className="flex w-full items-center gap-2.5 rounded-card px-2.5 py-2 text-start transition hover:bg-raised2"
                  >
                    <span
                      aria-hidden="true"
                      className={`grid h-4 w-4 shrink-0 place-items-center rounded-[5px] text-[10px] leading-none transition ${triBoxClass(state)}`}
                    >
                      {triGlyph(state)}
                    </span>
                    <span className="flex-1 text-txt">{t(FILTER_LABELS[key])}</span>
                    {state === 'include' ? (
                      <span className="text-[10px] text-accent">
                        {t('chapters.filter.state.include')}
                      </span>
                    ) : state === 'exclude' ? (
                      <span className="text-[10px] text-danger">
                        {t('chapters.filter.state.exclude')}
                      </span>
                    ) : null}
                  </button>
                )
              })}
              <p className="px-2.5 text-[10px] leading-relaxed text-txt3">
                {t('chapters.filter.hint')}
              </p>
            </section>

            {/* --- Sort ---------------------------------------------------- */}
            <section className="space-y-1 border-t border-line/70 pt-3">
              <span className="block px-1 pb-0.5 text-[11px] font-medium text-txt3">
                {t('chapters.controls.sort')}
              </span>
              {SORT_FIELDS.map((field) => {
                const active = sort.field === field
                return (
                  <button
                    key={field}
                    type="button"
                    onClick={() => selectChapterSort(field)}
                    className={`flex w-full items-center justify-between rounded-card px-2.5 py-2 text-start transition ${
                      active ? 'bg-raised2 text-txt' : 'text-txt2 hover:bg-raised2 hover:text-txt'
                    }`}
                  >
                    <span>{t(SORT_LABELS[field])}</span>
                    {active ? (
                      <span className="tnum text-[11px] font-medium text-accent">
                        {sort.direction === 'asc' ? '↑' : '↓'}
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </section>

            {/* --- Display ------------------------------------------------- */}
            <section className="space-y-2 border-t border-line/70 pt-3">
              <span className="block px-1 text-[11px] font-medium text-txt3">
                {t('chapters.controls.display')}
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-card bg-bg/60 p-1">
                {TITLE_MODES.map((mode) => {
                  const active = display.titleMode === mode
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setChapterDisplay({ titleMode: mode })}
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                        active
                          ? 'bg-accent text-accent-ink'
                          : 'text-txt2 hover:bg-raised2 hover:text-txt'
                      }`}
                    >
                      {t(TITLE_MODE_LABELS[mode])}
                    </button>
                  )
                })}
              </div>
            </section>
          </div>
        </>
      ) : null}
    </div>
  )
}
