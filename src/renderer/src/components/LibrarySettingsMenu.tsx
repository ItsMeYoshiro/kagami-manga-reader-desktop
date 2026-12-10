import { useEffect, useState } from 'react'
import {
  DISPLAY_MODES,
  FILTER_KEYS,
  SORT_FIELDS,
  activeFilterCount,
  type LibraryDisplayMode,
  type LibraryDisplaySettings,
  type LibraryFilterKey,
  type LibraryFilters,
  type LibrarySort,
  type SortField,
  type TriState,
} from '@/lib/library/controls'
import {
  cycleLibraryFilter,
  patchLibraryDisplay,
  resetLibraryFilters,
  selectLibrarySort,
} from '@/lib/library/viewStore'
import { FilterChip } from '@/components/ui'
import { SettingsIcon } from '@/components/ui/Icons'
import { useT, type Key } from '@/lib/i18n'

type Tab = 'filter' | 'sort' | 'display'
type ToggleKey = Exclude<keyof LibraryDisplaySettings, 'mode'>

const FILTER_LABEL: Record<LibraryFilterKey, Key> = {
  completed: 'library.filter.completed',
  started: 'library.filter.started',
  downloaded: 'library.filter.downloaded',
  unread: 'library.filter.unread',
  bookmarked: 'library.filter.bookmarked',
}

const SORT_LABEL: Record<SortField, Key> = {
  dateAdded: 'library.sort.dateAdded',
  totalChapters: 'library.sort.totalChapters',
  unread: 'library.sort.unread',
  name: 'library.sort.name',
}

const MODE_LABEL: Record<LibraryDisplayMode, Key> = {
  overlay: 'library.display.mode.overlay',
  comfortable: 'library.display.mode.comfortable',
  coverOnly: 'library.display.mode.coverOnly',
}

const OVERLAY_TOGGLES: readonly { key: ToggleKey; label: Key }[] = [
  { key: 'showTotalChaptersBadge', label: 'library.display.totalChapters' },
  { key: 'showDownloadedBadge', label: 'library.display.downloaded' },
  { key: 'showUnreadBadge', label: 'library.display.unread' },
  { key: 'showLanguage', label: 'library.display.language' },
  { key: 'showSource', label: 'library.display.source' },
  { key: 'showProgressBar', label: 'library.display.progressBar' },
]

const HEADER_TOGGLES: readonly { key: ToggleKey; label: Key }[] = [
  { key: 'showTitleCount', label: 'library.display.titleCount' },
  { key: 'showChapterCount', label: 'library.display.chapterCount' },
  { key: 'showUnreadCount', label: 'library.display.unreadCount' },
]

function stateGlyph(state: TriState): string {
  if (state === 'include') return '✓'
  if (state === 'exclude') return '✕'
  return ''
}

function stateBoxClass(state: TriState): string {
  if (state === 'include') return 'bg-accent text-accent-ink'
  if (state === 'exclude') return 'bg-danger/20 text-danger ring-1 ring-danger/60 ring-inset'
  return 'ring-1 ring-line ring-inset'
}

function CheckRow({
  checked,
  label,
  onToggle,
}: {
  checked: boolean
  label: string
  onToggle: () => void
}): React.ReactNode {
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      onClick={onToggle}
      className="flex w-full items-center gap-2.5 rounded-card px-2 py-1.5 text-start text-[13px] text-txt transition hover:bg-raised2"
    >
      <span
        aria-hidden="true"
        className={`grid h-4 w-4 shrink-0 place-items-center rounded-[5px] text-[10px] leading-none transition ${
          checked ? 'bg-accent text-accent-ink' : 'ring-1 ring-line ring-inset'
        }`}
      >
        {checked ? '✓' : ''}
      </span>
      <span className="min-w-0 flex-1">{label}</span>
    </button>
  )
}

/**
 * Unified Library settings popover grouping Filter, Sort, Display (including
 * Grid / Stacked folders view), and folder management behind one icon button.
 */
export function LibrarySettingsMenu({
  filters,
  sort,
  display,
  hasCategories,
  stacked,
  onStackedChange,
  onManageCategories,
  onOpenBookmarks,
}: {
  filters: LibraryFilters
  sort: LibrarySort
  display: LibraryDisplaySettings
  hasCategories: boolean
  stacked: boolean
  onStackedChange: (stacked: boolean) => void
  onManageCategories: () => void
  onOpenBookmarks?: () => void
}): React.ReactNode {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('filter')

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const filterCount = activeFilterCount(filters)
  const customized =
    filterCount > 0 || sort.field !== 'dateAdded' || sort.direction !== 'desc' || stacked

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={t('library.settings.button')}
        aria-label={t('library.settings.button')}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`relative inline-grid h-8 w-8 shrink-0 place-items-center rounded-full transition ${
          open || customized
            ? 'bg-raised2 text-txt ring-1 ring-inset ring-accent/50'
            : 'text-txt2 ring-1 ring-inset ring-line hover:bg-raised2 hover:text-txt'
        }`}
      >
        <SettingsIcon className="h-[18px] w-[18px]" />
        {filterCount > 0 ? (
          <span className="tnum absolute -end-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] leading-none font-semibold text-accent-ink">
            {filterCount}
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
            aria-label={t('library.settings.button')}
            className="absolute end-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-panel bg-raised p-3 shadow-2xl shadow-black/60 ring-1 ring-line"
          >
            <div className="mb-3 grid grid-cols-3 gap-1 rounded-card bg-bg/60 p-1" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'filter'}
                title={t('library.filter.title')}
                onClick={() => setTab('filter')}
                className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                  tab === 'filter'
                    ? 'bg-accent text-accent-ink'
                    : 'text-txt2 hover:bg-raised2 hover:text-txt'
                }`}
              >
                <span>{t('filters.button')}</span>
                {filterCount > 0 ? (
                  <span className="tnum text-[10px] opacity-80">({filterCount})</span>
                ) : null}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'sort'}
                title={t('library.sort.title')}
                onClick={() => setTab('sort')}
                className={`rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                  tab === 'sort'
                    ? 'bg-accent text-accent-ink'
                    : 'text-txt2 hover:bg-raised2 hover:text-txt'
                }`}
              >
                {t('library.sort.button')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'display'}
                title={t('library.display.title')}
                onClick={() => setTab('display')}
                className={`rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                  tab === 'display'
                    ? 'bg-accent text-accent-ink'
                    : 'text-txt2 hover:bg-raised2 hover:text-txt'
                }`}
              >
                {t('library.display.button')}
              </button>
            </div>

            {tab === 'filter' ? (
              <div>
                <p className="mb-1.5 px-2 text-[11px] leading-snug text-txt3">
                  {t('library.filter.hint')}
                </p>
                {FILTER_KEYS.map((key) => {
                  const state = filters[key]
                  return (
                    <button
                      key={key}
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={
                        state === 'include' ? true : state === 'exclude' ? 'mixed' : false
                      }
                      onClick={() => cycleLibraryFilter(key)}
                      className="flex w-full items-center gap-2.5 rounded-card px-2 py-2 text-start text-[13px] text-txt transition hover:bg-raised2"
                    >
                      <span
                        aria-hidden="true"
                        className={`grid h-4 w-4 shrink-0 place-items-center rounded-[5px] text-[10px] leading-none font-semibold transition ${stateBoxClass(state)}`}
                      >
                        {stateGlyph(state)}
                      </span>
                      <span className="min-w-0 flex-1">{t(FILTER_LABEL[key])}</span>
                      {state !== 'off' ? (
                        <span
                          className={`text-[10px] font-medium ${
                            state === 'exclude' ? 'text-danger' : 'text-accent'
                          }`}
                        >
                          {state === 'include'
                            ? t('library.filter.include')
                            : t('library.filter.exclude')}
                        </span>
                      ) : null}
                    </button>
                  )
                })}
                {filterCount > 0 ? (
                  <div className="mt-1.5 border-t border-line pt-1.5">
                    <button
                      type="button"
                      onClick={resetLibraryFilters}
                      className="w-full rounded-card px-2 py-1.5 text-start text-xs text-txt3 transition hover:bg-raised2 hover:text-txt"
                    >
                      {t('library.filter.clearAll')}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {tab === 'sort' ? (
              <div className="space-y-0.5">
                {SORT_FIELDS.map((field) => {
                  const active = sort.field === field
                  return (
                    <button
                      key={field}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => selectLibrarySort(field)}
                      className={`flex w-full items-center justify-between gap-2 rounded-card px-3 py-2 text-start text-[13px] transition ${
                        active
                          ? 'bg-accent/15 text-accent'
                          : 'text-txt2 hover:bg-raised2 hover:text-txt'
                      }`}
                    >
                      <span>{t(SORT_LABEL[field])}</span>
                      {active ? (
                        <span aria-hidden="true" className="tnum text-xs font-semibold">
                          {sort.direction === 'asc' ? '↑' : '↓'}
                        </span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            ) : null}

            {tab === 'display' ? (
              <div className="max-h-[60vh] overflow-y-auto pe-0.5">
                {hasCategories ? (
                  <div className="mb-3">
                    <p className="mb-2 px-1 text-[11px] font-medium text-txt3">
                      {t('library.display.view')}
                    </p>
                    <div className="flex flex-wrap gap-1.5 px-1">
                      <FilterChip active={!stacked} onClick={() => onStackedChange(false)}>
                        {t('categories.view.grid')}
                      </FilterChip>
                      <FilterChip active={stacked} onClick={() => onStackedChange(true)}>
                        {t('categories.view.folders')}
                      </FilterChip>
                    </div>
                  </div>
                ) : null}

                <div className={hasCategories ? 'border-t border-line pt-2.5' : ''}>
                  <p className="mb-2 px-1 text-[11px] font-medium text-txt3">
                    {t('library.display.layout')}
                  </p>
                  <div className="flex flex-wrap gap-1.5 px-1">
                    {DISPLAY_MODES.map((mode) => (
                      <FilterChip
                        key={mode}
                        active={display.mode === mode}
                        onClick={() => patchLibraryDisplay({ mode })}
                      >
                        {t(MODE_LABEL[mode])}
                      </FilterChip>
                    ))}
                  </div>
                </div>

                <div className="mt-3 border-t border-line pt-2.5">
                  <p className="mb-1 px-2 text-[11px] font-medium text-txt3">
                    {t('library.display.overlays')}
                  </p>
                  {OVERLAY_TOGGLES.map((item) => (
                    <CheckRow
                      key={item.key}
                      checked={display[item.key]}
                      label={t(item.label)}
                      onToggle={() => patchLibraryDisplay({ [item.key]: !display[item.key] })}
                    />
                  ))}
                </div>

                <div className="mt-2.5 border-t border-line pt-2.5">
                  <p className="mb-1 px-2 text-[11px] font-medium text-txt3">
                    {t('library.display.header')}
                  </p>
                  {HEADER_TOGGLES.map((item) => (
                    <CheckRow
                      key={item.key}
                      checked={display[item.key]}
                      label={t(item.label)}
                      onToggle={() => patchLibraryDisplay({ [item.key]: !display[item.key] })}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {hasCategories || onOpenBookmarks ? (
              <div className="mt-3 space-y-1 border-t border-line pt-2.5">
                {onOpenBookmarks ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      onOpenBookmarks()
                    }}
                    className="flex w-full items-center justify-between rounded-card px-2.5 py-2 text-start text-xs font-medium text-txt2 transition hover:bg-raised2 hover:text-txt"
                  >
                    <span>{t('bookmarks.title')}</span>
                    <span aria-hidden="true" className="text-txt3">
                      …
                    </span>
                  </button>
                ) : null}
                {hasCategories ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      onManageCategories()
                    }}
                    className="flex w-full items-center justify-between rounded-card px-2.5 py-2 text-start text-xs font-medium text-txt2 transition hover:bg-raised2 hover:text-txt"
                  >
                    <span>{t('categories.manage')}</span>
                    <span aria-hidden="true" className="text-txt3">
                      …
                    </span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  )
}
