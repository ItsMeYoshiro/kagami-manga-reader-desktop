import { gql } from 'graphql-request'

/** These preferences belong to the Suwayomi backend, not Electron's browser. */
export const SITE_PROTECTION_QUERY = gql`
  query SiteProtectionSettings {
    settings {
      flareSolverrEnabled
      flareSolverrUrl
      flareSolverrAsResponseFallback
      flareSolverrSessionTtl
      kcefEnabled
    }
  }
`

export const SET_SITE_PROTECTION_MUTATION = gql`
  mutation SetSiteProtection($enabled: Boolean!, $url: String!, $fallback: Boolean!, $sessionTtl: Int!) {
    setSettings(input: { settings: {
      flareSolverrEnabled: $enabled
      flareSolverrUrl: $url
      flareSolverrAsResponseFallback: $fallback
      flareSolverrSessionTtl: $sessionTtl
    } }) {
      settings {
        flareSolverrEnabled
        flareSolverrUrl
        flareSolverrAsResponseFallback
        flareSolverrSessionTtl
      }
    }
  }
`
