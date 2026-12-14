import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { platform } from '@/platform'
import { useLibraryUpdate } from '@/lib/library/LibraryUpdateProvider'
import { usePreferences } from '@/lib/preferences'
import { useLanguage } from '@/lib/i18n'
import { Button } from '@/components/ui'
import type { UpdateBatchSummary } from '@/lib/updates/feed'

function formatTitleList(summary: UpdateBatchSummary): string {
  const list = summary.titles.join(', ')
  return summary.overflowed || summary.mangaCount > summary.titles.length ? `${list}…` : list
}

function formatAcrossParams(summary: UpdateBatchSummary): { n: string | number; titles: string } {
  return {
    n: summary.overflowed ? `${summary.mangaCount}+` : summary.mangaCount,
    titles: formatTitleList(summary),
  }
}

/**
 * Router-level bridge for update notifications.
 *
 * Lives above `<Routes>` so clicking an OS desktop notification opens `/updates`
 * even when the reader is full-screen, and unfocused desktop notifications still
 * fire while keeping the fullscreen reader itself free of floating cards.
 */
export function LibraryUpdateBridge(): React.ReactNode {
  const navigate = useNavigate()
  const location = useLocation()
  const { tp } = useLanguage()
  const prefs = usePreferences()
  const { notice, dismissNotice } = useLibraryUpdate()
  const sentDesktop = useRef<string | null>(null)

  useEffect(() => {
    return platform.onNavigate((route) => {
      if (route === '/updates') dismissNotice()
      navigate(route)
    })
  }, [navigate, dismissNotice])

  // Opening Updates while looking at the window means the user is already
  // seeing the new chapters; if the window is unfocused/minimized we keep the
  // notice long enough to fire the desktop toast first.
  useEffect(() => {
    if (!notice || location.pathname !== '/updates') return
    if (typeof document !== 'undefined' && !document.hidden && document.hasFocus()) {
      dismissNotice()
    }
  }, [notice, location.pathname, dismissNotice])

  // Fire a native OS toast when the window is in the background; when Kagami
  // is already focused the calm in-app notice (or the Updates screen itself)
  // is enough.
  useEffect(() => {
    if (!notice || !prefs.notifyOnUpdates) return
    if (sentDesktop.current === notice.fingerprint) return
    if (typeof document === 'undefined' || (!document.hidden && document.hasFocus())) return

    sentDesktop.current = notice.fingerprint
    const title = tp('updates.notify.title', notice.chapterCount, {
      n: notice.overflowed ? `${notice.chapterCount}+` : notice.chapterCount,
    })
    const body = tp('updates.notify.across', notice.mangaCount, formatAcrossParams(notice))
    void platform.notify({ title, body, route: '/updates' })
    if (location.pathname === '/updates') dismissNotice()
  }, [notice, prefs.notifyOnUpdates, location.pathname, tp, dismissNotice])

  return null
}

/**
 * Floating summary card shown inside the shell when a library update finishes
 * with new chapters.
 */
export function LibraryUpdateNotice(): React.ReactNode {
  const navigate = useNavigate()
  const location = useLocation()
  const { t, tp } = useLanguage()
  const prefs = usePreferences()
  const { notice, dismissNotice } = useLibraryUpdate()

  if (!prefs.notifyOnUpdates || !notice || location.pathname === '/updates') return null

  const title = tp('updates.notify.title', notice.chapterCount, {
    n: notice.overflowed ? `${notice.chapterCount}+` : notice.chapterCount,
  })
  const body = tp('updates.notify.across', notice.mangaCount, formatAcrossParams(notice))

  return (
    <div
      role="status"
      className="pointer-events-auto w-[330px] rounded-panel border border-line bg-raised p-4 shadow-2xl"
    >
      <div className="flex items-start gap-3">
        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="tnum text-[13px] font-medium text-txt">{title}</p>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-txt2">{body}</p>

          <div className="mt-3 flex gap-2">
            <Button
              tone="primary"
              small
              onClick={() => {
                dismissNotice()
                navigate('/updates')
              }}
            >
              {t('updates.notify.action')}
            </Button>
            <Button tone="ghost" small onClick={dismissNotice}>
              {t('update.dismiss')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
