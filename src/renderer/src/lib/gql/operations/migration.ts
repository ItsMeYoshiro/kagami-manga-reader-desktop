import { gql } from 'graphql-request'

/** Batch a copied read state instead of sending one request per chapter. */
export const COPY_READ_CHAPTERS_MUTATION = gql`
  mutation CopyReadChapters($ids: [Int!]!) {
    updateChapters(input: { ids: $ids, patch: { isRead: true } }) {
      chapters { id isRead }
    }
  }
`
