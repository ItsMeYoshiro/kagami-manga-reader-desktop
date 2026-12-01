import { useState } from 'react'
import type { UserAgentProfile } from '@shared/types'
import { platform } from '@/platform'
import { useT } from '@/lib/i18n'
import { errorMessage } from '@/lib/format'
import { ProtectionServiceSettings } from './ProtectionServiceSettings'
import { evaluateSourceCheck, type SourceCheckResult } from '@/lib/sources/check'
import { diagnoseSourceFailure } from '@/lib/sources/diagnose'

const PROFILE_KEY = 'kagami.sites.userAgentProfiles'

function profileFor(url: string): UserAgentProfile {
  try {
    const host = new URL(url).hostname
    const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}') as Record<string, string>
    if (saved[host] === 'mobile' || saved[host] === 'desktop') return saved[host]
  } catch { /* A site URL or local storage may not be available yet. */ }
  return 'system'
}

function rememberProfile(url: string, profile: UserAgentProfile): void {
  try {
    const host = new URL(url).hostname
    const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}') as Record<string, string>
    saved[host] = profile
    localStorage.setItem(PROFILE_KEY, JSON.stringify(saved))
  } catch { /* The current session still works without persistence. */ }
}

export function SiteVerification({ url, onRetry, cause }: { url?: string | null; onRetry?: () => void | Promise<unknown>; cause?: unknown }): React.ReactNode {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [address, setAddress] = useState(url ?? '')
  const [profile, setProfile] = useState<UserAgentProfile>(() => profileFor(url ?? ''))
  const [busy, setBusy] = useState(false)
  const [awaitingClose, setAwaitingClose] = useState(false)
  const [error, setError] = useState('')
  const [checkResult, setCheckResult] = useState<SourceCheckResult | 'separate' | 'idle'>('idle')
  const [checkedError, setCheckedError] = useState('')
  const issue = diagnoseSourceFailure(checkedError || cause)
  const diagnosis = issue === 'rateLimit' ? t('site.problem.rateLimit')
    : issue === 'solverMissing' ? t('site.problem.solverMissing')
    : issue === 'challengeDisabled' ? t('site.problem.challengeDisabled')
    : issue === 'challenge' ? t('site.problem.challenge')
    : issue === 'network' ? t('site.problem.network') : t('site.problem.other')

  const verifySource = async (): Promise<void> => {
    if (!onRetry) { setCheckResult('unknown'); return }
    setBusy(true)
    try {
      const response = await onRetry()
      setCheckResult(evaluateSourceCheck(response))
      if (response && typeof response === 'object' && 'error' in response && response.error) {
        setCheckedError(errorMessage(response.error))
      } else setCheckedError('')
    } catch (cause) {
      setCheckResult('failed')
      setError(errorMessage(cause))
      setCheckedError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  const checkUrl = (): string => {
    const parsed = new URL(address.trim())
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      throw new Error(t('site.invalidUrl'))
    }
    return parsed.toString()
  }

  const run = async (mode: 'server' | 'browser'): Promise<void> => {
    setBusy(true)
    setError('')
    setCheckResult('idle')
    try {
      const site = checkUrl()
      rememberProfile(site, profile)
      if (mode === 'server') {
        setAwaitingClose(true)
        await platform.openServerWebView(site)
        // An independent Chromium window has a separate cookie jar. Only
        // Suwayomi's own KCEF view can carry its verification to extensions.
        // The browser's visible success alone is not sufficient: ask the
        // installed extension for manga again and inspect its actual result.
        await verifySource()
      } else {
        await platform.openSiteBrowser(site, profile)
        setCheckResult('separate')
      }
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setAwaitingClose(false)
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setAddress(url ?? '')
          setProfile(profileFor(url ?? ''))
          setError('')
          setCheckResult('idle')
          setCheckedError('')
          setOpen(true)
        }}
        className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs text-txt2 transition hover:border-accent hover:text-accent"
      >
        {t('site.verify')}
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-label={t('site.title')}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-panel border border-line bg-raised p-5 text-start shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{t('site.title')}</h2>
              <button type="button" className="rounded-md px-2 text-txt2 hover:text-txt" onClick={() => setOpen(false)} aria-label={t('site.close')}>✕</button>
            </div>
            <p className="mb-3 text-xs leading-relaxed text-txt2">{t('site.explanation')}</p>
            {cause || checkedError ? (
              <p className="mb-3 rounded-lg border border-line bg-bg p-3 text-xs text-txt2">
                {diagnosis}
                {checkedError ? <span className="mt-1 block break-words text-danger">{checkedError}</span> : null}
              </p>
            ) : null}
            <label className="mb-1 block text-xs text-txt2" htmlFor="site-address">{t('site.address')}</label>
            <input
              id="site-address"
              dir="ltr"
              className="mb-3 w-full rounded-lg border border-line bg-bg p-2 text-xs"
              value={address}
              onChange={(e) => { setAddress(e.target.value); setProfile(profileFor(e.target.value)) }}
              placeholder="https://example.org"
            />
            <label className="mb-1 block text-xs text-txt2" htmlFor="site-profile">{t('site.userAgent')}</label>
            <select
              id="site-profile"
              className="mb-3 w-full rounded-lg border border-line bg-bg p-2 text-xs"
              value={profile}
              onChange={(e) => setProfile(e.target.value as UserAgentProfile)}
            >
              <option value="system">{t('site.profile.system')}</option>
              <option value="desktop">{t('site.profile.desktop')}</option>
              <option value="mobile">{t('site.profile.mobile')}</option>
            </select>
            <p className="mb-3 text-xs leading-relaxed text-txt3">{t('site.profileHint')}</p>
            <p className="mb-3 rounded-lg border border-line bg-bg p-3 text-xs leading-relaxed text-txt2">{t('site.sessionHowto')}</p>
            <div className="flex flex-wrap gap-2">
              <button disabled={busy} onClick={() => void run('server')} className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-accent-ink disabled:opacity-50">{t('site.openServer')}</button>
              <button disabled={busy} onClick={() => void run('browser')} className="rounded-lg border border-line px-3 py-2 text-xs text-txt disabled:opacity-50">{t('site.openBrowser')}</button>
              {onRetry ? <button disabled={busy} onClick={() => void verifySource()} className="rounded-lg border border-line px-3 py-2 text-xs text-txt">{t('site.retry')}</button> : null}
            </div>
            {awaitingClose ? <p role="status" className="mt-3 text-xs text-accent">{t('site.waitingForClose')}</p> : null}
            {checkResult !== 'idle' ? (
              <p role="status" className={`mt-3 rounded-lg p-3 text-xs leading-relaxed ${checkResult === 'ok' ? 'bg-accent/10 text-accent' : checkResult === 'failed' ? 'bg-danger/10 text-danger' : 'bg-raised2 text-txt2'}`}>
                {checkResult === 'ok' ? t('site.check.ok') : checkResult === 'failed' ? t('site.check.failed') : checkResult === 'separate' ? t('site.check.separate') : t('site.check.unknown')}
              </p>
            ) : null}
            <p className="mt-3 text-xs leading-relaxed text-txt3">{t('site.sessionNote')}</p>
            <ProtectionServiceSettings />
            {error ? <p role="alert" className="mt-2 text-xs text-danger">{error}</p> : null}
          </section>
        </div>
      ) : null}
    </>
  )
}
