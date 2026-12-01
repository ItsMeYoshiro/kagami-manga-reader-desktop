import { useState } from 'react'
import type { PerformanceSnapshot } from '@shared/types'
import { platform } from '@/platform'
import { Button } from '@/components/ui'
import { setPreferences, usePreferences } from '@/lib/preferences'
import { SettingsIcon } from '@/components/ui/Icons'
import { RailMenu } from '@/components/RailMenu'
import { normalizePerformanceMode } from '@/lib/reader/performance'
import { useT } from '@/lib/i18n'

/**
 * App-wide preferences, at the foot of the navigation rail beside the language
 * picker.
 *
 * A screen of its own would be a lot of scaffolding for a short list. It sits
 * next to the language switch because both are the same kind of thing: a choice
 * about the app rather than about whatever screen is open.
 */
export function SettingsMenu(): React.ReactNode {
  const t = useT()
  const prefs = usePreferences()
  const [diagnostics, setDiagnostics] = useState('')
  const [busy, setBusy] = useState(false)
  const [snapshot, setSnapshot] = useState<PerformanceSnapshot | null>(null)
  const [perfBusy, setPerfBusy] = useState(false)
  const [perfError, setPerfError] = useState('')
  const inspect = async (clear = false) => {
    setPerfBusy(true); setPerfError('')
    try {
      if (clear) await platform.clearHttpCache()
      setSnapshot(await platform.performanceSnapshot())
    } catch { setPerfError(t('settings.performanceError')) }
    finally { setPerfBusy(false) }
  }
  const check = async () => {
    setBusy(true)
    const values = await Promise.allSettled([platform.getServerStatus(), platform.getManagedSolverStatus(), platform.checkForUpdate()])
    const info = values.map((value, i) => {
      if (value.status === 'rejected') return [t('settings.diagnosticsFailed'), String(value.reason)]
      if (i === 0 || i === 1) return [i === 0 ? 'Suwayomi' : 'FlareSolverr', 'phase' in value.value ? value.value.phase : 'unknown']
      return ['Kagami', 'current' in value.value ? value.value.current : 'unknown']
    }).map(pair => pair.join(': ')).join('\n')
    setDiagnostics(info)
    setBusy(false)
  }

  return (
    <RailMenu icon={<SettingsIcon />} label={t('nav.settings')} panelClass="w-80 max-h-[80vh] overflow-y-auto">
      {/* Ticking a checkbox should leave the menu open, so `close` goes unused
          here -- you may well want to change a second thing. */}
      {() => (<>
        <button
          role="menuitemcheckbox"
          aria-checked={prefs.checkForUpdates}
          onClick={() => setPreferences({ checkForUpdates: !prefs.checkForUpdates })}
          className="flex w-full items-start gap-3 rounded-card px-3 py-2.5 text-start transition hover:bg-raised2"
        >
          <span
            aria-hidden="true"
            className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-[5px] text-[10px] leading-none transition ${
              prefs.checkForUpdates ? 'bg-accent text-accent-ink' : 'ring-1 ring-line ring-inset'
            }`}
          >
            {prefs.checkForUpdates ? '✓' : ''}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-txt">{t('settings.checkUpdates')}</span>
            {/* Says exactly what the request is, so turning it off is an
                informed choice rather than a guess. */}
            <span className="mt-0.5 block text-[11px] leading-relaxed text-txt3">
              {t('settings.checkUpdatesHint')}
            </span>
          </span>
        </button>
        <div className="mt-2 space-y-2 border-t border-line px-3 py-3">
          <label className="block text-xs text-txt2" htmlFor="performance-mode">{t('settings.performance')}</label>
          <select id="performance-mode" value={prefs.performanceMode} onChange={e => setPreferences({ performanceMode: normalizePerformanceMode(e.target.value) })} className="w-full rounded-lg border border-line bg-bg p-2 text-xs">
            <option value="low">{t('settings.performanceLow')}</option>
            <option value="balanced">{t('settings.performanceBalanced')}</option>
            <option value="fast">{t('settings.performanceFast')}</option>
          </select>
          <p className="text-[11px] text-txt3">{t('settings.performanceHint')}</p>
          {platform.isDesktop ? <div className="space-y-2">
            <div className="flex flex-wrap gap-1">
              <Button small disabled={perfBusy} onClick={() => void inspect()}>{t('settings.performanceInspect')}</Button>
              <Button small disabled={perfBusy} onClick={() => { if (window.confirm(t('settings.cacheConfirm'))) void inspect(true) }}>{t('settings.cacheClear')}</Button>
            </div>
            {snapshot ? <div dir="auto" className="space-y-1 rounded-lg bg-bg p-2 text-xs text-txt2">
              <p>{t('settings.cacheSize')}: {(snapshot.cacheBytes / 1048576).toFixed(1)} MiB</p>
              <p>{t('settings.electronMemory')}: {(snapshot.processes.reduce((sum, m) => sum + m.workingSetKiB, 0) / 1024).toFixed(1)} MiB</p>
              <p className="text-txt3">{t('settings.metricsHint')}</p>
            </div> : null}
            {perfError ? <p role="alert" className="text-xs text-danger">{perfError}</p> : null}
          </div> : null}
        </div>
        <div className="mt-2 space-y-2 border-t border-line px-3 py-3">
          <Button small disabled={busy} onClick={() => void check()}>{t('settings.diagnostics')}</Button>
          {diagnostics ? <><pre dir="ltr" className="whitespace-pre-wrap break-words rounded-lg bg-bg p-2 text-xs text-txt2">{diagnostics}</pre><Button small onClick={() => void navigator.clipboard.writeText(diagnostics).catch(() => {})}>{t('settings.copyDiagnostics')}</Button></> : null}
        </div>
      </>)}
    </RailMenu>
  )
}
