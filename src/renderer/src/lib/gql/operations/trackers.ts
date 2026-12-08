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
