import { gql } from 'graphql-request'

/**
 * Recently fetched chapters for titles currently in the user's library,
 * ordered by fetch time descending (with source order as tie-breaker).
 *
 * Chapters that arrived together with the title (`fetchedAt <= inLibraryAt + margin`)
 * are filtered out client-side so newly added or backup-restored series never
 * flood "Today" with their entire back catalog.
 */
export const UPDATES_CHAPTERS_QUERY = gql`
  query UpdatesChapters($first: Int!, $offset: Int!) {
    chapters(
      filter: { inLibrary: { equalTo: true } }
      order: [{ by: FETCHED_AT, byType: DESC }, { by: SOURCE_ORDER, byType: DESC }]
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
