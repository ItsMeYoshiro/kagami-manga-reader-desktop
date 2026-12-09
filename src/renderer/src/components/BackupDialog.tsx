import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { RESTORE_STATUS_QUERY } from '@/lib/gql/operations/backup'
import { BackupRestoreState, type RestoreStatusQuery } from '@/lib/gql/generated/graphql'
import { exportBackup, restoreBackup, validateBackup } from '@/lib/backup/client'
import { isSupportedBackupFile } from '@/lib/backup/validation'
import {
  recordKnownSourceNames,
  recordMissingSources,
} from '@/lib/backup/missingSourcesStore'
import { useLibrary } from '@/lib/queries'
import { Button } from '@/components/ui'
import { errorMessage } from '@/lib/format'
import { useT } from '@/lib/i18n'

const FINISHED = [BackupRestoreState.Success, BackupRestoreState.Failure]

/**
 * Export and restore, in a modal of its own: restoring writes into the
 * library, which deserves the user's full attention rather than a corner of
 * some other screen.
 *
 * A restore only starts from the button under the check's result, so whoever
 * presses it has seen which sources the backup needs and this install lacks.
 */
export function BackupDialog({ open, onClose }: { open: boolean; onClose: () => void }): React.ReactNode {
  const t = useT()
  const qc = useQueryClient()
  const library = useLibrary()
  const dialog = useRef<HTMLDialogElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [restoreId, setRestoreId] = useState('')

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const exporting = useMutation({ mutationFn: exportBackup })

  const check = useMutation({
    mutationFn: validateBackup,
    onSuccess: (data) => {
      const missing = data.validateBackup.missingSources
      if (missing.length === 0) return
      const libraryMissingIds = new Set(
        (library.data?.mangas.nodes ?? [])
          .filter((m) => m.source === null && m.sourceId !== '0')
          .map((m) => m.sourceId),
      )
      recordKnownSourceNames(missing, libraryMissingIds)
    },
  })

  const restore = useMutation({
    mutationFn: restoreBackup,
    onSuccess: setRestoreId,
  })

  const status = useQuery({
    queryKey: ['restore-status', restoreId],
    enabled: restoreId !== '',
    queryFn: () => request<RestoreStatusQuery>(RESTORE_STATUS_QUERY, { id: restoreId }),
    refetchInterval: (query) =>
      FINISHED.includes(query.state.data?.restoreStatus?.state as BackupRestoreState) ? false : 1000,
  })
  const state = status.data?.restoreStatus?.state
  const running = restore.isPending || (restoreId !== '' && !FINISHED.includes(state as BackupRestoreState))

  const recordedFor = useRef('')

  useEffect(() => {
    if (state !== BackupRestoreState.Success) return
    if (restoreId !== '' && recordedFor.current !== restoreId) {
      recordedFor.current = restoreId
      const missing = check.data?.validateBackup.missingSources ?? []
      if (missing.length > 0) recordMissingSources(missing)
    }
    // A restore can touch nearly everything on screen.
    void qc.invalidateQueries()
  }, [state, restoreId, check.data, qc])

  const choose = (next: File | null): void => {
    setFile(next)
    setRestoreId('')
    restore.reset()
    check.reset()
    if (next && isSupportedBackupFile(next.name, next.size)) check.mutate(next)
  }

  const invalid = file !== null && !isSupportedBackupFile(file.name, file.size)
  const missingSources = check.data?.validateBackup.missingSources ?? []
  const missingTrackers = check.data?.validateBackup.missingTrackers ?? []

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onCancel={(e) => {
        if (running) e.preventDefault()
      }}
      // Clicks on the backdrop land on the dialog element itself.
      onClick={(e) => {
        if (e.target === e.currentTarget && !running) onClose()
      }}
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-panel bg-raised p-0 text-txt shadow-2xl shadow-black/60 ring-1 ring-line backdrop:bg-black/60"
    >
      <div className="space-y-5 p-5 text-[13px]">
        <h2 className="font-display text-lg">{t('backup.title')}</h2>

        <section className="space-y-2">
          <h3 className="font-medium">{t('backup.export')}</h3>
          <p className="text-xs leading-relaxed text-txt3">{t('backup.exportHint')}</p>
          <Button tone="neutral" disabled={exporting.isPending} onClick={() => exporting.mutate()}>
            {exporting.isPending ? t('backup.exporting') : t('backup.exportAction')}
          </Button>
          {exporting.error ? (
            <p role="alert" className="text-xs text-danger">
              {t('backup.exportFailed', { error: errorMessage(exporting.error) })}
            </p>
          ) : null}
        </section>

        <section className="space-y-2 border-t border-line pt-4">
          <h3 className="font-medium">{t('backup.restore')}</h3>
          <p className="text-xs leading-relaxed text-txt3">{t('backup.restoreHint')}</p>
          <input
            type="file"
            accept=".tachibk,.zip"
            disabled={running}
            onChange={(e) => choose(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-txt2 file:me-3 file:rounded-full file:border-0 file:bg-raised2 file:px-3 file:py-1.5 file:text-txt"
          />

          {invalid ? (
            <p role="alert" className="text-xs text-danger">{t('backup.invalidFile')}</p>
          ) : check.isPending ? (
            <p className="text-xs text-txt3">{t('backup.checking')}</p>
          ) : check.error ? (
            <p role="alert" className="text-xs text-danger">
              {t('backup.checkFailed', { error: errorMessage(check.error) })}
            </p>
          ) : check.data ? (
            <div className="space-y-2 rounded-card bg-bg/60 p-3 text-xs">
              {missingSources.length === 0 && missingTrackers.length === 0 ? (
                <p className="text-txt2">{t('backup.complete')}</p>
              ) : null}
              {missingSources.length > 0 ? (
                <p className="text-warn">
                  {t('backup.missingSources', { names: missingSources.map((s) => s.name).join(', ') })}
                </p>
              ) : null}
              {missingTrackers.length > 0 ? (
                <p className="text-warn">
                  {t('backup.missingTrackers', { names: missingTrackers.map((s) => s.name).join(', ') })}
                </p>
              ) : null}
              <p className="leading-relaxed text-txt3">{t('backup.restoreWarning')}</p>
              {restoreId === '' ? (
                <Button
                  tone="primary"
                  disabled={running}
                  onClick={() => file && restore.mutate(file)}
                >
                  {restore.isPending ? t('backup.starting') : t('backup.restoreAction')}
                </Button>
              ) : null}
            </div>
          ) : null}

          {restore.error ? (
            <p role="alert" className="text-xs text-danger">
              {t('backup.restoreFailed', { error: errorMessage(restore.error) })}
            </p>
          ) : null}
          {restoreId !== '' ? (
            <p role="status" className={`text-xs ${state === BackupRestoreState.Failure ? 'text-danger' : 'text-txt2'}`}>
              {state === BackupRestoreState.Success
                ? t('backup.restored')
                : state === BackupRestoreState.Failure
                  ? t('backup.restoreFailed', { error: '' })
                  : t('backup.restoring', {
                      done: status.data?.restoreStatus?.mangaProgress ?? 0,
                      total: status.data?.restoreStatus?.totalManga ?? 0,
                    })}
            </p>
          ) : null}
        </section>

        <div className="flex justify-end">
          <Button disabled={running} onClick={onClose}>
            {t('backup.close')}
          </Button>
        </div>
      </div>
    </dialog>
  )
}
