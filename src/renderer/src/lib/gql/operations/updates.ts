import { gql } from 'graphql-request'

/**
 * Recent chapters for titles currently in the user's library, ordered by
 * release date descending (falling back to fetch time and source order).
 *
 * Ordering by `UPLOAD_DATE` rather than `FETCHED_AT` keeps newly added or
 * backup-restored titles from flooding "Today" with their entire back catalog,
 * since Suwayomi stamps every chapter of a newly fetched title with the same
 * `fetchedAt` timestamp.
 */
export const UPDATES_CHAPTERS_QUERY = gql`
  query UpdatesChapters($first: Int!, $offset: Int!) {
    chapters(
      filter: { inLibrary: { equalTo: true } }
      order: [
        { by: UPLOAD_DATE, byType: DESC }
        { by: FETCHED_AT, byType: DESC }
        { by: SOURCE_ORDER, byType: DESC }
      ]
      first: $first
      offset: $offset
    ) {
      totalCount
      pageInfo {
        hasNextPage
      }
      nodes {
        id
        name
        chapterNumber
        uploadDate
        fetchedAt
        isRead
        isDownloaded
        lastPageRead
        pageCount
        scanlator
        manga {
          id
          title
          thumbnailUrl
          inLibraryAt
          source {
            displayName
          }
        }
      }
    }
  }
`
