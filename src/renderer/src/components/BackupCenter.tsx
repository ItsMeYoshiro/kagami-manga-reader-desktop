import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { CREATE_BACKUP_MUTATION, RESTORE_STATUS_QUERY } from '@/lib/gql/operations/backup'
import { downloadServerBackup, restoreBackup, validateBackup, validateBackupFile, type BackupValidation } from '@/lib/backup/client'
import { errorMessage } from '@/lib/format'
import { useT } from '@/lib/i18n'

type RestoreStatus = { restoreStatus: { state: string; mangaProgress: number; totalManga: number } | null }

/** Manual native Suwayomi/Mihon backup import. Never imports before validation and consent. */
export function BackupCenter(): React.ReactNode {
  const t = useT()
  const qc = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [validated, setValidated] = useState<BackupValidation | null>(null)
  const currentFile = useRef<File | null>(null)
  const [restoreId, setRestoreId] = useState('')
  const [error, setError] = useState('')

  const create = useMutation({
    mutationFn: async () => {
      const result = await request<{ createBackup: { url: string } }>(CREATE_BACKUP_MUTATION)
      await downloadServerBackup(result.createBackup.url)
    },
  })
  const check = useMutation({
    mutationFn: async (selected: File) => {
      validateBackupFile(selected)
      return validateBackup(selected)
    },
    onSuccess: (result, selected) => { if (currentFile.current === selected) setValidated(result) },
  })
  const restore = useMutation({
    mutationFn: async () => {
      if (!file || !validated) throw new Error('Validate a backup before restoring it.')
      const result = await restoreBackup(file)
      if (!result.restoreBackup?.id) throw new Error(t('backup.failed'))
      setRestoreId(result.restoreBackup.id)
    },
  })
  const status = useQuery({
    queryKey: ['restore-status', restoreId],
    enabled: !!restoreId,
    queryFn: () => request<RestoreStatus>(RESTORE_STATUS_QUERY, { id: restoreId }),
    refetchInterval: (query) => ['SUCCESS', 'FAILURE'].includes(query.state.data?.restoreStatus?.state ?? '') ? false : 2000,
  })
  const state = status.data?.restoreStatus?.state
  const running = restore.isPending || (!!restoreId && state !== 'SUCCESS' && state !== 'FAILURE')
  useEffect(() => {
    if (state !== 'SUCCESS') return
    void qc.invalidateQueries({ queryKey: ['library'] })
    void qc.invalidateQueries({ queryKey: ['categories'] })
    void qc.invalidateQueries({ queryKey: ['manga'] })
    void qc.invalidateQueries({ queryKey: ['reader-chapter'] })
  }, [state, qc])

  const selectedFile = (next: File | null): void => {
    if (running) return
    currentFile.current = next
    check.reset()
    restore.reset()
    setFile(next)
    setValidated(null)
    setRestoreId('')
    setError('')
  }

  return (
    <details className="shrink-0 border-b border-line/40 px-6 py-2 text-xs text-txt2">
      <summary className="cursor-pointer select-none font-medium">{t('backup.title')}</summary>
      <div className="mt-3 space-y-3 rounded-lg border border-line bg-raised p-4">
        <p>{t('backup.hint')}</p>
        <button type="button" onClick={() => create.mutate()} disabled={create.isPending || running} className="rounded-lg border border-line px-3 py-2 hover:text-accent disabled:opacity-50">
          {create.isPending ? t('backup.exporting') : t('backup.export')}
        </button>
        <div className="border-t border-line pt-3">
          <label className="mb-2 block">{t('backup.select')}</label>
          <input type="file" accept=".tachibk,.zip" disabled={running || check.isPending} onChange={(event) => selectedFile(event.target.files?.[0] ?? null)} className="block w-full text-xs" />
          {file ? <button type="button" disabled={check.isPending || running} onClick={() => { setError(''); setValidated(null); check.mutate(file) }} className="mt-2 rounded-lg border border-line px-3 py-2 hover:text-accent">{check.isPending ? t('backup.checking') : t('backup.validate')}</button> : null}
          {validated && !check.isPending ? (
            <div className="mt-3 rounded-lg border border-line p-3">
              <p className="mb-2">{t('backup.validated')}</p>
              {validated.validateBackup.missingSources.length > 0 ? <p className="text-warn">{t('backup.missingSources')}: {validated.validateBackup.missingSources.map((source) => source.name).join('، ')}</p> : null}
              {validated.validateBackup.missingTrackers.length > 0 ? <p className="text-warn">{t('backup.missingTrackers')}: {validated.validateBackup.missingTrackers.map((tracker) => tracker.name).join('، ')}</p> : null}
              <p className="my-2">{t('backup.restoreWarning')}</p>
              <button type="button" onClick={() => { if (window.confirm(t('backup.confirm'))) restore.mutate() }} disabled={running || !!restoreId} className="rounded-lg bg-accent px-3 py-2 font-semibold text-accent-ink disabled:opacity-50">
                {restore.isPending ? t('backup.restoring') : t('backup.restore')}
              </button>
            </div>
          ) : null}
          {status.data?.restoreStatus ? <p role="status" className="mt-2">{state === 'SUCCESS' ? t('backup.finished') : state === 'FAILURE' ? t('backup.failed') : t('backup.status', { state: t('backup.restoring'), done: status.data.restoreStatus.mangaProgress, total: status.data.restoreStatus.totalManga })}</p> : null}
        </div>
        {create.error || check.error || restore.error || status.error || error ? <p role="alert" className="text-danger">{error || errorMessage(create.error || check.error || restore.error || status.error)}</p> : null}
      </div>
    </details>
  )
}
