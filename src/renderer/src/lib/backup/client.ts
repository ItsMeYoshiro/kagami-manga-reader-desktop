import { assetUrl, request } from '@/lib/gql/client'
import {
  CREATE_BACKUP_MUTATION,
  RESTORE_BACKUP_MUTATION,
  VALIDATE_BACKUP_QUERY,
} from '@/lib/gql/operations/backup'
import type {
  CreateBackupMutation,
  RestoreBackupMutation,
  ValidateBackupQuery,
} from '@/lib/gql/generated/graphql'
import { isSupportedBackupFile } from './validation'

/**
 * A GraphQL request carrying a file. graphql-request cannot send one, so this
 * speaks the multipart request spec that Suwayomi's Upload scalar expects.
 */
async function upload<T>(document: string, file: File): Promise<T> {
  if (!isSupportedBackupFile(file.name, file.size)) {
    throw new Error('not a backup file')
  }
  const endpoint = assetUrl('/api/graphql')
  if (!endpoint) throw new Error('server not connected')

  const form = new FormData()
  form.append('operations', JSON.stringify({ query: document, variables: { backup: null } }))
  form.append('map', JSON.stringify({ '0': ['variables.backup'] }))
  form.append('0', file, file.name)

  const response = await fetch(endpoint, { method: 'POST', body: form })
  const body = (await response.json().catch(() => ({}))) as {
    data?: T
    errors?: { message: string }[]
  }
  if (!response.ok || body.errors?.length || !body.data) {
    throw new Error(body.errors?.map((e) => e.message).join('; ') || `HTTP ${response.status}`)
  }
  return body.data
}

export const validateBackup = (file: File): Promise<ValidateBackupQuery> =>
  upload<ValidateBackupQuery>(VALIDATE_BACKUP_QUERY, file)

/** Starts a restore. Returns the job id that restoreStatus answers for. */
export async function restoreBackup(file: File): Promise<string> {
  const data = await upload<RestoreBackupMutation>(RESTORE_BACKUP_MUTATION, file)
  return data.restoreBackup?.id ?? ''
}

/**
 * Has the server write a backup, then hands it to the browser as a download,
 * which Electron turns into a Save dialog.
 */
export async function exportBackup(): Promise<void> {
  const { createBackup } = await request<CreateBackupMutation>(CREATE_BACKUP_MUTATION)
  const endpoint = assetUrl('/api/graphql')
  const address = assetUrl(createBackup?.url)
  // The URL comes back from the server; only fetch it from that same server.
  if (!endpoint || !address || new URL(endpoint).origin !== new URL(address).origin) {
    throw new Error('backup URL is not on the local server')
  }
  const response = await fetch(address)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const blob = URL.createObjectURL(await response.blob())
  try {
    const link = document.createElement('a')
    link.href = blob
    link.download = `kagami-${new Date().toISOString().slice(0, 10)}.tachibk`
    link.click()
  } finally {
    // Revoked later, not now: the download reads from it after click() returns.
    setTimeout(() => URL.revokeObjectURL(blob), 60_000)
  }
}
