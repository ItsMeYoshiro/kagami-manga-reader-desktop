import { useState } from 'react'
import { setPreferences, usePreferences } from '@/lib/preferences'
import { setGlobalIncognitoMode, useIncognito } from '@/lib/incognito'
import { SettingsIcon } from '@/components/ui/Icons'
import { RailMenu } from '@/components/RailMenu'
import { BackupDialog } from '@/components/BackupDialog'
import { IncognitoSourcesDialog } from '@/components/IncognitoSourcesDialog'
import { TrackersDialog } from '@/components/TrackersDialog'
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
  const incognito = useIncognito()
  // Outside the flyout, which unmounts as soon as the menu closes.
  const [backupOpen, setBackupOpen] = useState(false)
  const [incognitoSourcesOpen, setIncognitoSourcesOpen] = useState(false)
  const [trackersOpen, setTrackersOpen] = useState(false)

  return (
    <>
    <RailMenu icon={<SettingsIcon />} label={t('nav.settings')} panelClass="w-72">
      {/* Ticking a checkbox should leave the menu open, so only the item that
          opens a dialog uses `close` -- you may well want to change a second
          thing. */}
      {(close) => (
        <>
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
        <button
          role="menuitemcheckbox"
          aria-checked={prefs.notifyOnUpdates}
          onClick={() => setPreferences({ notifyOnUpdates: !prefs.notifyOnUpdates })}
          className="flex w-full items-start gap-3 rounded-card px-3 py-2.5 text-start transition hover:bg-raised2"
        >
          <span
            aria-hidden="true"
            className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-[5px] text-[10px] leading-none transition ${
              prefs.notifyOnUpdates ? 'bg-accent text-accent-ink' : 'ring-1 ring-line ring-inset'
            }`}
          >
            {prefs.notifyOnUpdates ? '✓' : ''}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-txt">{t('settings.notifyUpdates')}</span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-txt3">
              {t('settings.notifyUpdatesHint')}
            </span>
          </span>
        </button>
        <button
          role="menuitemcheckbox"
          aria-checked={prefs.autoSyncTrackers}
          onClick={() => setPreferences({ autoSyncTrackers: !prefs.autoSyncTrackers })}
          className="flex w-full items-start gap-3 rounded-card px-3 py-2.5 text-start transition hover:bg-raised2"
        >
          <span
            aria-hidden="true"
            className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-[5px] text-[10px] leading-none transition ${
              prefs.autoSyncTrackers ? 'bg-accent text-accent-ink' : 'ring-1 ring-line ring-inset'
            }`}
          >
            {prefs.autoSyncTrackers ? '✓' : ''}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-txt">{t('settings.autoSyncTrackers')}</span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-txt3">
              {t('settings.autoSyncTrackersHint')}
            </span>
          </span>
        </button>
        <button
          role="menuitemcheckbox"
          aria-checked={incognito.global}
          onClick={() => setGlobalIncognitoMode(!incognito.global)}
          className="flex w-full items-start gap-3 rounded-card px-3 py-2.5 text-start transition hover:bg-raised2"
        >
          <span
            aria-hidden="true"
            className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-[5px] text-[10px] leading-none transition ${
              incognito.global ? 'bg-accent text-accent-ink' : 'ring-1 ring-line ring-inset'
            }`}
          >
            {incognito.global ? '✓' : ''}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-txt">{t('incognito.global')}</span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-txt3">
              {t('incognito.globalHint')}
            </span>
          </span>
        </button>
        <button
          role="menuitem"
          onClick={() => {
            close()
            setIncognitoSourcesOpen(true)
          }}
          className="flex w-full flex-col items-start rounded-card px-3 py-2.5 text-start transition hover:bg-raised2"
        >
          <span className="flex w-full items-center justify-between gap-2 text-[13px] text-txt">
            <span>{t('incognito.sources.menu')}</span>
            {incognito.sourceIds.length > 0 ? (
              <span className="tnum rounded-full bg-raised2 px-2 py-0.5 text-[11px] text-txt2">
                {incognito.sourceIds.length}
              </span>
            ) : null}
          </span>
          <span className="mt-0.5 text-[11px] leading-relaxed text-txt3">
            {t('incognito.sources.menuHint')}
          </span>
        </button>
        <button
          role="menuitem"
          onClick={() => {
            close()
            setTrackersOpen(true)
          }}
          className="flex w-full flex-col items-start rounded-card px-3 py-2.5 text-start transition hover:bg-raised2"
        >
          <span className="text-[13px] text-txt">{t('trackers.menu')}</span>
          <span className="mt-0.5 text-[11px] leading-relaxed text-txt3">{t('trackers.menuHint')}</span>
        </button>
        <button
          role="menuitem"
          onClick={() => {
            close()
            setBackupOpen(true)
          }}
          className="flex w-full flex-col items-start rounded-card px-3 py-2.5 text-start transition hover:bg-raised2"
        >
          <span className="text-[13px] text-txt">{t('backup.menu')}</span>
          <span className="mt-0.5 text-[11px] leading-relaxed text-txt3">{t('backup.menuHint')}</span>
        </button>
        </>
      )}
    </RailMenu>
    <BackupDialog open={backupOpen} onClose={() => setBackupOpen(false)} />
    <IncognitoSourcesDialog
      open={incognitoSourcesOpen}
      onClose={() => setIncognitoSourcesOpen(false)}
    />
    <TrackersDialog open={trackersOpen} onClose={() => setTrackersOpen(false)} />
    </>
  )
}
