export type SourceFailureKind = 'rateLimit' | 'solverMissing' | 'challengeDisabled' | 'challenge' | 'network' | 'other'

/** Source errors vary by extension; hints are evidence-based, never a bypass claim. */
export function diagnoseSourceFailure(error: unknown): SourceFailureKind {
  const message = error instanceof Error ? error.message : String(error ?? '')
  if (/\b429\b|rate.?limit|too many requests/i.test(message)) return 'rateLimit'
  if (/flare.?solverr|byparr/i.test(message) && /ECONNREFUSED|failed to connect|not running|connection refused/i.test(message)) return 'solverMissing'
  if (/cloudflare bypass currently disabled/i.test(message)) return 'challengeDisabled'
  if (/cloudflare|captcha|cf_clearance|\b403\b|\b503\b|challenge/i.test(message)) return 'challenge'
  if (/timed? out|ENOTFOUND|EAI_AGAIN|network|socket|dns/i.test(message)) return 'network'
  return 'other'
}
