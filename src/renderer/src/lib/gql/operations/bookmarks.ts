import { gql } from 'graphql-request'

/**
 * Every chapter currently bookmarked across the server, ordered newest first
 * within each series.
 */
export const BOOKMARKED_CHAPTERS_QUERY = gql`
  query BookmarkedChapters {
    chapters(
      filter: { isBookmarked: { equalTo: true } }
      order: [{ by: SOURCE_ORDER, byType: DESC }]
    ) {
      nodes {
        id
        name
        chapterNumber
        uploadDate
        isRead
        isBookmarked
        isDownloaded
        lastPageRead
        pageCount
        sourceOrder
        manga {
          id
          title
          thumbnailUrl
          inLibrary
          source {
            displayName
          }
        }
      }
    }
  }
`

export const UPDATE_CHAPTERS_BOOKMARK_MUTATION = gql`
  mutation UpdateChaptersBookmark($ids: [Int!]!, $isBookmarked: Boolean!) {
    updateChapters(input: { ids: $ids, patch: { isBookmarked: $isBookmarked } }) {
      chapters {
        id
        isBookmarked
      }
    }
  }
`
