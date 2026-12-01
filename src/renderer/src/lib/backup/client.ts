import { assetUrl } from '@/lib/gql/client'
import { isSupportedBackupFile } from './validation'

/** Suwayomi's GraphQL Upload scalar uses the multipart request specification. */
async function uploadBackup<T>(document: string, file: File): Promise<T> {
  const form = new FormData()
  form.append('operations', JSON.stringify({ query: document, variables: { backup: null } }))
  form.append('map', JSON.stringify({ '0': ['variables.backup'] }))
  form.append('0', file, file.name)
  const endpoint = assetUrl('/api/graphql')
  if (!endpoint) throw new Error('Suwayomi is not connected')
  const response = await fetch(endpoint, { method: 'POST', body: form })
  const body = (await response.json()) as { data?: T; errors?: { message: string }[] }
  if (!response.ok || body.errors?.length || !body.data) {
    throw new Error(body.errors?.map((error) => error.message).join('; ') || `HTTP ${response.status}`)
  }
  return body.data
}

export type BackupValidation = {
  validateBackup: { missingSources: { name: string }[]; missingTrackers: { name: string }[] }
}

export function validateBackup(file: File): Promise<BackupValidation> {
  return uploadBackup(`query CheckImportedBackup($backup: Upload!) {
    validateBackup(input: { backup: $backup }) {
      missingSources { name }
      missingTrackers { name }
    }
  }`, file)
}

export function restoreBackup(file: File): Promise<{ restoreBackup: { id: string } }> {
  return uploadBackup(`mutation RestoreImportedBackup($backup: Upload!) {
    restoreBackup(input: { backup: $backup }) { id }
  }`, file)
}

export function validateBackupFile(file: File): void {
  if (!isSupportedBackupFile(file.name, file.size)) {
    throw new Error('Select a valid .tachibk or .zip backup smaller than 128 MiB.')
  }
}

/** Download only from the same local Suwayomi instance used by the app. */
export async function downloadServerBackup(path: string): Promise<void> {
  const endpoint = assetUrl('/api/graphql')
  const address = assetUrl(path)
  if (!endpoint || !address || new URL(endpoint).origin !== new URL(address).origin) {
    throw new Error('Backup URL must belong to the local Suwayomi server')
  }
  const response = await fetch(address)
  if (!response.ok) throw new Error(`Backup download failed: HTTP ${response.status}`)
  const blob = await response.blob()
  const local = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = local
  link.download = `kagami-${new Date().toISOString().slice(0, 10)}.tachibk`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(local), 60_000)
}
