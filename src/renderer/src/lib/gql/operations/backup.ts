import { gql } from 'graphql-request'

export const CREATE_BACKUP_MUTATION = gql`
  mutation CreateKagamiBackup { createBackup(input: {}) { url } }
`

export const RESTORE_STATUS_QUERY = gql`
  query KagamiRestoreStatus($id: String!) {
    restoreStatus(id: $id) { state mangaProgress totalManga }
  }
`

export const SYNC_LIBRARY_MUTATION = gql`
  mutation StartLibrarySync { startSync(input: {}) { result } }
`
