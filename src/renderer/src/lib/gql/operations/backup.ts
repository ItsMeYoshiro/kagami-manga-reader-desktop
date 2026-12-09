import { gql } from 'graphql-request'

/*
 * Backups are Suwayomi's own format (.tachibk, the same as Mihon's), so they
 * travel between Kagami, Suwayomi and Mihon.
 *
 * Server settings are left out in both directions. They hold the server's
 * login (authMode, authUsername, authPassword): exported, a password would sit
 * in a file people pass around; restored from another setup, they could switch
 * authentication on and lock Kagami out of its own server.
 */

export const CREATE_BACKUP_MUTATION = gql`
  mutation CreateBackup {
    createBackup(input: { flags: { includeServerSettings: false } }) {
      url
    }
  }
`

/** Sent as multipart (see lib/backup/client.ts): the file is an Upload. */
export const VALIDATE_BACKUP_QUERY = gql`
  query ValidateBackup($backup: Upload!) {
    validateBackup(input: { backup: $backup }) {
      missingSources {
        id
        name
      }
      missingTrackers {
        name
      }
    }
  }
`

/** Sent as multipart (see lib/backup/client.ts): the file is an Upload. */
export const RESTORE_BACKUP_MUTATION = gql`
  mutation RestoreBackup($backup: Upload!) {
    restoreBackup(input: { backup: $backup, flags: { includeServerSettings: false } }) {
      id
    }
  }
`

export const RESTORE_STATUS_QUERY = gql`
  query RestoreStatus($id: String!) {
    restoreStatus(id: $id) {
      state
      mangaProgress
      totalManga
    }
  }
`
