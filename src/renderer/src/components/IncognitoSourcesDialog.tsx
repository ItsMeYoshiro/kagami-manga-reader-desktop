import { useEffect, useMemo, useRef, useState } from 'react'
import { assetUrl } from '@/lib/gql/client'
import { useSources } from '@/lib/queries'
import {
  clearAllSourceIncognito,
  toggleSourceIncognitoMode,
  useIncognito,
} from '@/lib/incognito'
import { Button, SearchField } from '@/components/ui'
import { IncognitoIcon } from '@/components/ui/Icons'
import { useT } from '@/lib/i18n'

/**
 * Dialog for managing persistent per-source incognito mode.
 *
 * Turning incognito on for a source pauses history and reading-progress
 * recording for titles from that source across restarts, even when global
 * incognito is off.
 */
export function IncognitoSourcesDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}): React.ReactNode {
  const t = useT()
  const ref = useRef<HTMLDialogElement>(null)
  const { sourceIds } = useIncognito()
  const sources = useSources()
  const [filter, setFilter] = useState('')

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
    if (!open) setFilter('')
  }, [open])

  const pausedSet = useMemo(() => new Set(sourceIds), [sourceIds])

  const rows = useMemo(() => {
    const installed = sources.data?.sources.nodes ?? []
    const byId = new Map(installed.map((s) => [s.id, s]))
    const list: Array<{ id: string; name: string; lang: string | null; iconUrl: string | null }> =
      installed.map((s) => ({
        id: s.id,
        name: s.displayName,
        lang:
          s.id !== '0' && s.lang && s.lang.toLowerCase() !== 'localsourcelang'
            ? s.lang.toUpperCase()
            : null,
        iconUrl: s.iconUrl,
      }))

    // Keep paused source IDs whose extensions were uninstalled visible so the
    // user can always clear them.
    for (const id of sourceIds) {
      if (byId.has(id)) continue
      list.push({ id, name: t('incognito.sources.unknown', { id }), lang: null, iconUrl: null })
    }

    const q = filter.trim().toLowerCase()
    const filtered = q
      ? list.filter((s) => s.name.toLowerCase().includes(q) || (s.lang ?? '').toLowerCase().includes(q))
      : list

    return filtered.sort((a, b) => {
      const aPaused = pausedSet.has(a.id) ? 0 : 1
      const bPaused = pausedSet.has(b.id) ? 0 : 1
      if (aPaused !== bPaused) return aPaused - bPaused
      return a.name.localeCompare(b.name)
    })
  }, [sources.data, sourceIds, filter, pausedSet, t])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="m-auto w-[min(30rem,calc(100%-2rem))] rounded-panel bg-raised p-0 text-txt shadow-2xl shadow-black/60 ring-1 ring-line backdrop:bg-black/60"
    >
      <div className="space-y-4 p-5 text-[13px]">
        <div>
          <h2 className="font-display text-lg">{t('incognito.sources.title')}</h2>
          <p className="mt-1 text-xs leading-relaxed text-txt3">{t('incognito.sources.hint')}</p>
        </div>

        {(sources.data?.sources.nodes.length ?? 0) > 6 ? (
          <SearchField
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t('incognito.sources.search')}
            className="w-full"
          />
        ) : null}

        <div className="max-h-72 overflow-y-auto rounded-card bg-surface p-1.5">
          {rows.length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-txt3">{t('incognito.sources.empty')}</p>
          ) : (
            <ul className="space-y-0.5">
              {rows.map((s) => {
                const paused = pausedSet.has(s.id)
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={paused}
                      onClick={() => toggleSourceIncognitoMode(s.id)}
                      className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-start transition hover:bg-raised2"
                    >
                      <span
                        aria-hidden="true"
                        className={`grid h-4 w-4 shrink-0 place-items-center rounded-[5px] text-[10px] leading-none transition ${
                          paused ? 'bg-accent text-accent-ink' : 'ring-1 ring-line ring-inset'
                        }`}
                      >
                        {paused ? '✓' : ''}
                      </span>

                      <span className="h-5 w-5 shrink-0 overflow-hidden rounded bg-raised2">
                        {s.iconUrl ? (
                          <img src={assetUrl(s.iconUrl)} alt="" className="h-full w-full object-cover" />
                        ) : null}
                      </span>

                      <span className="min-w-0 flex-1 truncate text-[13px] text-txt">{s.name}</span>

                      {s.lang ? (
                        <span className="shrink-0 text-[11px] text-txt3">{s.lang}</span>
                      ) : null}

                      {paused ? (
                        <span
                          aria-hidden="true"
                          className="inline-grid h-5 w-5 shrink-0 place-items-center rounded-full bg-txt text-bg"
                        >
                          <IncognitoIcon className="h-3.5 w-3.5" />
                        </span>
                      ) : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          {sourceIds.length > 0 ? (
            <Button tone="ghost" small onClick={clearAllSourceIncognito}>
              {t('incognito.sources.clearAll')}
            </Button>
          ) : (
            <span />
          )}
          <Button onClick={onClose}>{t('backup.close')}</Button>
        </div>
      </div>
    </dialog>
  )
}
