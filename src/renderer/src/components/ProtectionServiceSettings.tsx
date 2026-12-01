import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { SITE_PROTECTION_QUERY, SET_SITE_PROTECTION_MUTATION } from '@/lib/gql/operations/siteProtection'
import { useT } from '@/lib/i18n'
import { errorMessage } from '@/lib/format'
import { platform } from '@/platform'

type Settings = { settings: {
  flareSolverrEnabled: boolean | null
  flareSolverrUrl: string | null
  flareSolverrAsResponseFallback: boolean | null
  flareSolverrSessionTtl: number | null
  kcefEnabled: boolean | null
} }
const DEFAULT_URL = 'http://127.0.0.1:8191'

/** Bundled local solver starts with Kagami; custom endpoints remain optional. */
export function ProtectionServiceSettings(): React.ReactNode {
  const t = useT()
  const qc = useQueryClient()
  const [enabled, setEnabled] = useState(false)
  const [url, setUrl] = useState(DEFAULT_URL)
  const [fallback, setFallback] = useState(false)
  const [sessionTtl, setSessionTtl] = useState(15)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [testing, setTesting] = useState(false)
  const [reachable, setReachable] = useState<boolean | null>(null)
  const managed = useQuery({
    queryKey: ['managed-solver-status'],
    queryFn: () => platform.getManagedSolverStatus(),
    refetchInterval: 4000,
  })
  const settings = useQuery({
    queryKey: ['site-protection-settings'],
    queryFn: () => request<Settings>(SITE_PROTECTION_QUERY),
  })

  useEffect(() => {
    if (!settings.data) return
    setEnabled(settings.data.settings.flareSolverrEnabled ?? false)
    setUrl(settings.data.settings.flareSolverrUrl || DEFAULT_URL)
    setFallback(settings.data.settings.flareSolverrAsResponseFallback ?? false)
    setSessionTtl(settings.data.settings.flareSolverrSessionTtl ?? 15)
  }, [settings.data])

  // Check the real local service once when opening the dialog. A checked box
  // in Suwayomi is not evidence that FlareSolverr/Byparr is running.
  useEffect(() => {
    const config = settings.data?.settings
    if (!config?.flareSolverrEnabled || !config.flareSolverrUrl) return
    let active = true
    void platform.probeSolver(config.flareSolverrUrl).then((result) => {
      if (active) setReachable(result.reachable)
    }).catch(() => {
      if (active) setReachable(false)
    })
    return () => { active = false }
  }, [settings.data?.settings.flareSolverrEnabled, settings.data?.settings.flareSolverrUrl])

  const update = useMutation({
    mutationFn: async () => {
      const parsed = new URL(url.trim())
      if (parsed.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) ||
          parsed.username || parsed.password || !parsed.port || parsed.pathname !== '/' || parsed.search || parsed.hash) {
        throw new Error(t('site.solver.invalidUrl'))
      }
      if (!Number.isSafeInteger(sessionTtl) || sessionTtl < 1 || sessionTtl > 1440) {
        throw new Error(t('site.solver.invalidTtl'))
      }
      await request(SET_SITE_PROTECTION_MUTATION, { enabled, url: parsed.origin, fallback, sessionTtl })
    },
    onSuccess: () => {
      setSaved(true)
      void qc.invalidateQueries({ queryKey: ['site-protection-settings'] })
    },
  })

  const testConnection = async (): Promise<void> => {
    setTesting(true)
    setError('')
    setReachable(null)
    try {
      const result = await platform.probeSolver(url.trim())
      setReachable(result.reachable)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="mt-4 border-t border-line pt-3">
      <h3 className="mb-1 text-sm font-semibold">{t('site.solver.title')}</h3>
      <p className="mb-2 text-xs leading-relaxed text-txt3">{t('site.solver.help')}</p>
      {managed.data ? (
        <p role="status" className={`mb-3 rounded-lg border border-line p-2 text-xs ${['ready', 'external'].includes(managed.data.phase) ? 'text-accent' : 'text-txt2'}`}>
          {managed.data.phase === 'ready' ? t('site.solver.managedReady')
            : managed.data.phase === 'external' ? t('site.solver.managedExternal')
            : managed.data.phase === 'starting' ? t('site.solver.managedStarting')
            : managed.data.phase === 'missing' ? t('site.solver.managedMissing')
            : managed.data.phase === 'failed' ? t('site.solver.managedFailed')
            : t('site.solver.managedStarting')}
          {managed.data.detail ? <span className="mt-1 block break-words" dir="ltr">{managed.data.detail}</span> : null}
        </p>
      ) : null}
      {settings.data?.settings.kcefEnabled === false ? <p role="alert" className="mb-3 rounded-lg bg-warn/10 p-2 text-xs text-warn">{t('site.webviewDisabled')}</p> : null}
      <label className="mb-2 flex cursor-pointer items-center gap-2 text-xs text-txt2">
        <input
          type="checkbox"
          checked={enabled}
          disabled={settings.isPending || update.isPending}
          onChange={(event) => { setEnabled(event.target.checked); setSaved(false) }}
        />
        {t('site.solver.enable')}
      </label>
      <label className="mb-2 flex cursor-pointer items-center gap-2 text-xs text-txt2">
        <input type="checkbox" checked={fallback} disabled={!enabled || settings.isPending || update.isPending} onChange={(event) => { setFallback(event.target.checked); setSaved(false) }} />
        {t('site.solver.fallback')}
      </label>
      <label className="mb-2 flex items-center gap-2 text-xs text-txt2">
        {t('site.solver.ttl')}
        <input type="number" min={1} max={1440} step={1} disabled={!enabled || settings.isPending || update.isPending} value={sessionTtl} onChange={(event) => { setSessionTtl(Number(event.target.value)); setSaved(false) }} className="w-20 rounded-lg border border-line bg-bg px-2 py-1 text-center" />
      </label>
      <p className="mb-2 text-[11px] leading-relaxed text-txt3">{t('site.solver.fallbackHint')}</p>
      <div className="flex gap-2">
        <input
          dir="ltr"
          aria-label={t('site.solver.address')}
          className="min-w-0 flex-1 rounded-lg border border-line bg-bg p-2 text-xs"
          value={url}
          disabled={settings.isPending || update.isPending}
          onChange={(event) => { setUrl(event.target.value); setSaved(false); setReachable(null) }}
        />
        <button
          type="button"
          disabled={settings.isPending || update.isPending}
          className="rounded-lg border border-line px-3 py-2 text-xs disabled:opacity-50"
          onClick={() => { setError(''); update.mutate(undefined, { onError: (cause) => setError(errorMessage(cause)) }) }}
        >
          {update.isPending ? t('site.solver.saving') : t('site.solver.save')}
        </button>
        <button type="button" disabled={testing || update.isPending} onClick={() => void testConnection()} className="rounded-lg border border-line px-3 py-2 text-xs disabled:opacity-50">
          {testing ? t('site.solver.testing') : t('site.solver.test')}
        </button>
      </div>
      {reachable !== null ? <p role="status" className={`mt-2 text-xs ${reachable ? 'text-accent' : 'text-danger'}`}>{reachable ? t('site.solver.reachable') : t('site.solver.unreachable')}</p> : null}
      {settings.error || error ? <p role="alert" className="mt-2 text-xs text-danger">{error || errorMessage(settings.error)}</p> : null}
      {saved ? <p role="status" className="mt-2 text-xs text-txt2">{t('site.solver.saved')}</p> : null}
    </div>
  )
}
