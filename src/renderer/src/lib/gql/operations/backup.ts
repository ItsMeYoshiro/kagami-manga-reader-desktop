import { gql } from 'graphql-request'

export const CREATE_BACKUP_MUTATION = gql`
  mutation CreateKagamiBackup { createBackup(input: { flags: { includeServerSettings: false } }) { url } }
`

export const RESTORE_STATUS_QUERY = gql`
  query KagamiRestoreStatus($id: String!) {
    restoreStatus(id: $id) { state mangaProgress totalManga }
  }
`

export const SYNC_LIBRARY_MUTATION = gql`
  mutation StartLibrarySync { startSync(input: {}) { result } }
`

// Never export or restore server credentials or authentication configuration.
export const VALIDATE_BACKUP_QUERY = gql`
  query CheckImportedBackup($backup: Upload!) {
    validateBackup(input: { backup: $backup }) {
      missingSources { name }
      missingTrackers { name }
    }
  }
`
export const RESTORE_BACKUP_MUTATION = gql`
  mutation RestoreImportedBackup($backup: Upload!) {
    restoreBackup(input: { backup: $backup, flags: { includeServerSettings: false } }) { id }
  }
`
