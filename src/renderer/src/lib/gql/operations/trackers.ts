import { gql } from 'graphql-request'

/**
 * Every tracker Suwayomi exposes.
 *
 * Intentionally omits `authUrl`: trackers that use OAuth2 + PKCE (such as
 * MyAnimeList) regenerate their in-memory `codeVerifier` whenever `authUrl` is
 * resolved. Fetching `authUrl` here would silently invalidate an in-flight
 * login if this query refetched while the browser tab was open.
 */
export const TRACKERS_QUERY = gql`
  query Trackers {
    trackers {
      nodes {
        id
        name
        icon
        isLoggedIn
        isTokenExpired
        supportsPrivateTracking
        supportsReadingDates
        supportsTrackDeletion
        statuses {
          value
          name
        }
        scores
      }
    }
  }
`

/**
 * Resolved on demand right as the user initiates sign-in, so PKCE verifiers
 * stay fresh and credentials-only trackers (returning `null`) can be detected
 * without hardcoding tracker IDs.
 */
export const TRACKER_AUTH_URL_QUERY = gql`
  query TrackerAuthUrl($id: Int!) {
    tracker(id: $id) {
      id
      authUrl
    }
  }
`

export const MANGA_TRACK_RECORDS_QUERY = gql`
  query MangaTrackRecords($mangaId: Int!) {
    trackRecords(condition: { mangaId: $mangaId }) {
      nodes {
        id
        mangaId
        trackerId
        remoteId
        libraryId
        title
        lastChapterRead
        totalChapters
        status
        score
        displayScore
        startDate
        finishDate
        private
        remoteUrl
      }
    }
  }
`

/**
 * Searches a tracker catalog for matching titles. Intentionally omits
 * `coverUrl` so the renderer's strict CSP never needs remote image hosts.
 */
export const SEARCH_TRACKER_QUERY = gql`
  query SearchTracker($trackerId: Int!, $query: String!) {
    searchTracker(input: { trackerId: $trackerId, query: $query }) {
      trackSearches {
        remoteId
        title
        publishingStatus
        publishingType
        startDate
        summary
        totalChapters
        trackingUrl
      }
    }
  }
`

export const LOGIN_TRACKER_OAUTH_MUTATION = gql`
  mutation LoginTrackerOAuth($trackerId: Int!, $callbackUrl: String!) {
    loginTrackerOAuth(input: { trackerId: $trackerId, callbackUrl: $callbackUrl }) {
      tracker {
        id
        isLoggedIn
        isTokenExpired
      }
    }
  }
`

export const LOGIN_TRACKER_CREDENTIALS_MUTATION = gql`
  mutation LoginTrackerCredentials($trackerId: Int!, $username: String!, $password: String!) {
    loginTrackerCredentials(
      input: { trackerId: $trackerId, username: $username, password: $password }
    ) {
      tracker {
        id
        isLoggedIn
        isTokenExpired
      }
    }
  }
`

export const LOGOUT_TRACKER_MUTATION = gql`
  mutation LogoutTracker($trackerId: Int!) {
    logoutTracker(input: { trackerId: $trackerId }) {
      tracker {
        id
        isLoggedIn
        isTokenExpired
      }
    }
  }
`

export const BIND_TRACK_MUTATION = gql`
  mutation BindTrack($mangaId: Int!, $trackerId: Int!, $remoteId: LongString!, $private: Boolean) {
    bindTrack(
      input: { mangaId: $mangaId, trackerId: $trackerId, remoteId: $remoteId, private: $private }
    ) {
      trackRecord {
        id
        mangaId
        trackerId
        remoteId
        title
        lastChapterRead
        totalChapters
        status
        score
        displayScore
        startDate
        finishDate
        private
        remoteUrl
      }
    }
  }
`

export const UPDATE_TRACK_MUTATION = gql`
  mutation UpdateTrack(
    $recordId: Int!
    $status: Int
    $lastChapterRead: Float
    $scoreString: String
    $startDate: LongString
    $finishDate: LongString
    $private: Boolean
  ) {
    updateTrack(
      input: {
        recordId: $recordId
        status: $status
        lastChapterRead: $lastChapterRead
        scoreString: $scoreString
        startDate: $startDate
        finishDate: $finishDate
        private: $private
      }
    ) {
      trackRecord {
        id
        lastChapterRead
        totalChapters
        status
        score
        displayScore
        startDate
        finishDate
        private
      }
    }
  }
`

export const FETCH_TRACK_MUTATION = gql`
  mutation FetchTrack($recordId: Int!) {
    fetchTrack(input: { recordId: $recordId }) {
      trackRecord {
        id
        lastChapterRead
        totalChapters
        status
        score
        displayScore
        startDate
        finishDate
        private
      }
    }
  }
`

export const UNBIND_TRACK_MUTATION = gql`
  mutation UnbindTrack($recordId: Int!, $deleteRemoteTrack: Boolean) {
    unbindTrack(input: { recordId: $recordId, deleteRemoteTrack: $deleteRemoteTrack }) {
      trackRecord {
        id
      }
    }
  }
`

export const TRACK_PROGRESS_MUTATION = gql`
  mutation TrackProgress($mangaId: Int!) {
    trackProgress(input: { mangaId: $mangaId }) {
      trackRecords {
        id
        lastChapterRead
        status
      }
    }
  }
`
