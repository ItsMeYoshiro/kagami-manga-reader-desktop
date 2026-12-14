import { gql } from 'graphql-request'

/**
 * Chapters with a recorded `lastReadAt` timestamp on the server, ordered most
 * recently read first.
 *
 * Reading directly from Suwayomi means history survives reinstalls, reflects
 * reading done in other clients connected to the same server, and naturally
 * excludes incognito sessions because incognito never writes progress.
 */
export const HISTORY_CHAPTERS_QUERY = gql`
  query HistoryChapters($first: Int!, $offset: Int!, $after: LongString!) {
    chapters(
      filter: { lastReadAt: { greaterThan: $after } }
      order: [{ by: LAST_READ_AT, byType: DESC }, { by: ID, byType: DESC }]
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
        lastReadAt
        lastPageRead
        pageCount
        isRead
        manga {
          id
          title
          thumbnailUrl
          source {
            displayName
          }
        }
      }
    }
  }
`
