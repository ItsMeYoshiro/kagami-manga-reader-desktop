/** Query refetch results are evidence from the extension, not from the browser. */
export type SourceCheckResult = 'ok' | 'failed' | 'unknown'

export function evaluateSourceCheck(value: unknown): SourceCheckResult {
  if (!value || typeof value !== 'object') return 'unknown'
  if ('isError' in value && value.isError === true) return 'failed'
  if ('isSuccess' in value && value.isSuccess === true) return 'ok'
  return 'unknown'
}
