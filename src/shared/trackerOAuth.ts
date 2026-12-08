/**
 * Pure URL and state helpers for Suwayomi's tracker OAuth flow.
 *
 * Shared between the Electron main process (which runs the temporary loopback
 * listener) and the renderer (which validates manual callback URLs). Keeping
 * this pure lets unit tests cover every security check directly.
 */

export interface TrackerOAuthState {
  redirectUrl: string
  clientName: string
  trackerId: number
  /** Random per-attempt token verified on callback to block local CSRF. */
  nonce: string
}

export type CallbackCheck =
  | { ok: true }
  | {
      ok: false
      reason: 'invalid_url' | 'nonce_mismatch' | 'oauth_error' | 'missing_token'
      error?: string
    }

/** Only HTTPS URLs may be opened in the browser for tracker authorization. */
export function isSafeHttpsUrl(raw: string | null | undefined): boolean {
  if (!raw) return false
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'https:' && parsed.hostname.length > 0
  } catch {
    return false
  }
}

/**
 * Attaches the `state` payload read by `https://suwayomi.org/tracker-oauth`.
 *
 * Suwayomi's redirect handler reads `state.redirectUrl` from either the query
 * string (MAL, Shikimori, Bangumi) or the hash fragment rewritten to a query
 * string (AniList's implicit grant) and forwards the full parameter string
 * verbatim — preserving `state.nonce` for our loopback verification.
 */
export function buildTrackerOAuthUrl(authUrl: string, state: TrackerOAuthState): string {
  if (!isSafeHttpsUrl(authUrl)) {
    throw new Error('Tracker authUrl must be an HTTPS URL')
  }
  const url = new URL(authUrl)
  url.searchParams.set('state', JSON.stringify(state))
  return url.toString()
}

function readParams(url: URL): URLSearchParams {
  if (url.search && url.search.length > 1) return url.searchParams
  if (url.hash && url.hash.length > 1) return new URLSearchParams(url.hash.slice(1))
  return new URLSearchParams()
}

/**
 * Validates an incoming loopback OAuth redirect before handing it back to the
 * renderer for `loginTrackerOAuth`.
 *
 * Never echoes tokens or codes in error messages, so callers can safely report
 * the failure reason without risking secret leakage into logs or UI alerts.
 */
export function verifyTrackerOAuthCallback(
  callbackUrl: string,
  expectedNonce: string,
): CallbackCheck {
  let parsed: URL
  try {
    parsed = new URL(callbackUrl)
  } catch {
    return { ok: false, reason: 'invalid_url' }
  }

  const params = readParams(parsed)
  const rawState = params.get('state')
  if (!rawState || !expectedNonce) {
    return { ok: false, reason: 'nonce_mismatch' }
  }

  try {
    const state = JSON.parse(rawState) as { nonce?: unknown }
    if (typeof state.nonce !== 'string' || state.nonce !== expectedNonce) {
      return { ok: false, reason: 'nonce_mismatch' }
    }
  } catch {
    return { ok: false, reason: 'nonce_mismatch' }
  }

  const oauthError = params.get('error')
  if (oauthError) {
    const description = params.get('error_description')
    return {
      ok: false,
      reason: 'oauth_error',
      error: description ? `${oauthError}: ${description}` : oauthError,
    }
  }

  if (!params.get('code') && !params.get('access_token')) {
    return { ok: false, reason: 'missing_token' }
  }

  return { ok: true }
}

/**
 * Validates a callback URL pasted manually by the user (fallback for browser
 * mode or environments where the loopback bounce cannot complete).
 */
export function normalizeManualCallbackUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (!['https:', 'http:', 'tachiyomi:'].includes(parsed.protocol)) return null
    const params = readParams(parsed)
    if (!params.get('code') && !params.get('access_token')) return null
    return parsed.toString()
  } catch {
    return null
  }
}
