/**
 * Pure server-error normalization and classification helpers.
 *
 * Kept free of React, i18n, and GraphQL imports so edge cases from
 * graphql-request and Suwayomi-Server can be unit-tested directly.
 */

const GRAPHQL_PREFIX_RE = /Exception while fetching data \(\/[^)]*\)\s*:\s*/g
const NO_CHAPTERS_RE = /^no chapters found\.?$/i

/** Pulls the first GraphQL error message from a graphql-request ClientError, if present. */
function graphqlErrorMessage(e: unknown): string | null {
  if (!e || typeof e !== 'object') return null
  const response = (e as { response?: unknown }).response
  if (!response || typeof response !== 'object') return null
  const errors = (response as { errors?: unknown }).errors
  if (!Array.isArray(errors)) return null
  for (const item of errors) {
    if (item && typeof item === 'object' && typeof (item as { message?: unknown }).message === 'string') {
      const msg = (item as { message: string }).message.trim()
      if (msg) return msg
    }
  }
  return null
}

/**
 * Extracts the human-readable line from a Suwayomi / graphql-request error.
 *
 * graphql-request appends `: {"response":...,"request":...}` to Error.message,
 * and Suwayomi often prefixes messages with
 * `Exception while fetching data (/field) :` followed by a Java stack trace.
 * Returns an empty string when nothing meaningful remains so callers can supply
 * a localized fallback.
 */
export function cleanServerError(e: unknown): string {
  const raw = graphqlErrorMessage(e) ?? (e instanceof Error ? e.message : String(e ?? ''))
  const withoutPrefix = raw.replace(GRAPHQL_PREFIX_RE, '')
  const firstLine =
    withoutPrefix
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean) ?? ''
  const clean = firstLine.split(/:\s*\{"response"/)[0].trim()
  return clean.length > 160 ? `${clean.slice(0, 160)}…` : clean
}

/**
 * True when Suwayomi reports that a source returned zero chapters for a title
 * (common on MangaDex for licensed/removed works or missing language editions).
 */
export function isNoChaptersError(e: unknown): boolean {
  const clean = cleanServerError(e)
  return NO_CHAPTERS_RE.test(clean)
}
