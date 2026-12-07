import { gql } from 'graphql-request'

/** Batch a copied read state instead of sending one request per chapter. */
export const COPY_READ_CHAPTERS_MUTATION = gql`
  mutation CopyReadChapters($ids: [Int!]!) {
    updateChapters(input: { ids: $ids, patch: { isRead: true } }) {
      chapters { id isRead }
    }
  }
`

/**
 * Minimal source IDs for library titles, fetched only when the user opens
 * migration so sources they already trust are queried first.
 */
export const LIBRARY_SOURCES_QUERY = gql`
  query LibrarySources {
    mangas(filter: { inLibrary: { equalTo: true } }) {
      nodes {
        sourceId
      }
    }
  }
`
