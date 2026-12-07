/**
 * Fast, pure title matching and source prioritization for Source Migration.
 *
 * Designed around three constraints:
 *  - **speed**: zero extra network calls; ranks sources already used in the
 *    user's library first so the most likely matches arrive in the first batch;
 *  - **recall**: handles edition tags (`(Official)`, `[Colored]`), punctuation,
 *    diacritics, leading articles, and subtitle variations without requiring
 *    literal substring identity;
 *  - **precision**: rejects short-substring false positives (e.g. "Hero"
 *    matching "The Return of The Disaster-Class Hero") using token overlap and
 *    length-ratio guards.
 */

export type MatchTier = 'exact' | 'strong' | 'partial' | 'none'

export interface TitleMatchScore {
  tier: MatchTier
  /** Higher is better, in [0, 1]. */
  score: number
}

const EDITION_TAG_RE =
  /\s*[\(\[](?:official|colored|full\s*color|fan\s*colored|uncensored|censored|webtoon|manhwa|manhua|manga|tapas|tappytoon|lezhin|digital|hd|hq|raw|remastered|reupload|promo|oneshot|one-shot|colored\s*version)[\)\]]/gi

const LEADING_ARTICLE_RE = /^(?:the|a|an)\s+(?=\S)/i
const STOP_WORDS = new Set(['the', 'a', 'an', 'of', 'in', 'to', 'and', 'no', 'wa', 'ga'])

/** Normalizes Latin diacritics, Arabic letters, punctuation, and edition tags. */
export function cleanTitleForMatch(value: string): string {
  return value
    .replace(EDITION_TAG_RE, ' ')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    // Merge possessives ("reader's" -> "readers") before stripping punctuation so
    // "Reader's" and "Readers" tokenize identically instead of spawning a stray "s".
    .replace(/['’]s\b/g, 's')
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function stripLeadingArticle(clean: string): string {
  return clean.replace(LEADING_ARTICLE_RE, '').trim()
}

function tokenize(clean: string): string[] {
  const raw = clean.split(' ').filter(Boolean)
  if (raw.length <= 2) return raw
  const significant = raw.filter((tok) => tok.length > 1 && !STOP_WORDS.has(tok))
  return significant.length > 0 ? significant : raw
}

/**
 * Extracts a shorter core title for an optional 1-click retry when a title
 * carries a subtitle or parenthetical (e.g. "Pick Me Up, Infinite Gacha" ->
 * "Pick Me Up", "Solo Leveling: Ragnarok" -> "Solo Leveling").
 *
 * Returns `null` when no meaningful shorter core exists.
 */
export function extractFallbackQuery(title: string): string | null {
  const trimmed = title.trim()
  if (!trimmed) return null

  const withoutBrackets = trimmed.replace(/\s*[\(\[][^\)\]]+[\)\]]\s*/g, ' ').trim()
  let candidate = withoutBrackets

  const splitMatch = /^(.+?)(?:\s*[:—–|/]\s*|\s+-\s+|,\s+).+$/.exec(candidate)
  if (splitMatch) {
    candidate = splitMatch[1].trim()
  }

  const candClean = cleanTitleForMatch(candidate)
  if (!candClean || candidate.toLocaleLowerCase() === trimmed.toLocaleLowerCase()) return null
  // Require enough signal so we never suggest a 1-word generic fallback like "The".
  const tokens = tokenize(candClean)
  if (candClean.length < 4 || (tokens.length < 2 && candClean.length < 6)) return null
  return candidate
}

/**
 * Scores how closely `candidateTitle` matches `query` (either the manga's title
 * or an alternate title the user typed).
 */
export function scoreTitleMatch(query: string, candidateTitle: string): TitleMatchScore {
  const qClean = cleanTitleForMatch(query)
  const cClean = cleanTitleForMatch(candidateTitle)
  if (!qClean || !cClean) return { tier: 'none', score: 0 }

  if (qClean === cClean) return { tier: 'exact', score: 1 }

  const qCore = stripLeadingArticle(qClean)
  const cCore = stripLeadingArticle(cClean)
  if (qCore && qCore === cCore) return { tier: 'exact', score: 0.98 }

  const qTokens = tokenize(qCore)
  const cTokens = tokenize(cCore)
  const qSet = new Set(qTokens)
  const cSet = new Set(cTokens)

  let overlap = 0
  for (const tok of qSet) {
    if (cSet.has(tok)) overlap++
  }

  const minCount = Math.min(qSet.size, cSet.size)
  const maxCount = Math.max(qSet.size, cSet.size)
  const dice = maxCount > 0 ? (2 * overlap) / (qSet.size + cSet.size) : 0
  const containment = minCount > 0 ? overlap / minCount : 0
  const lenRatio = Math.min(qCore.length, cCore.length) / Math.max(qCore.length, cCore.length)

  // Prefix/substring match only counts when the shorter side carries enough of
  // the title to rule out 1-word false positives ("Hero", "Solo", "Return").
  const isSubstring = cCore.includes(qCore) || qCore.includes(cCore)
  if (isSubstring && (lenRatio >= 0.45 || (minCount >= 2 && containment === 1))) {
    const score = Number((0.72 + 0.23 * Math.max(dice, lenRatio)).toFixed(3))
    return { tier: score >= 0.85 ? 'strong' : 'partial', score }
  }

  // Token-based match for minor rewordings, subtitle swaps, or pluralization.
  if (overlap >= 2 && dice >= 0.65) {
    return { tier: 'strong', score: Number((0.68 + 0.25 * dice).toFixed(3)) }
  }

  if (overlap >= 2 && (dice >= 0.5 || (containment >= 0.8 && lenRatio >= 0.4))) {
    return { tier: 'partial', score: Number((0.45 + 0.3 * dice).toFixed(3)) }
  }

  // Single-word titles (e.g. "Berserk", "Lookism", "Blame"): require exact
  // token containment + reasonable length ratio so unrelated titles stay out.
  if (minCount === 1 && overlap === 1 && lenRatio >= 0.55) {
    return { tier: 'partial', score: Number((0.5 + 0.3 * lenRatio).toFixed(3)) }
  }

  return { tier: 'none', score: 0 }
}

export interface MigrationSource {
  id: string
  displayName: string
  lang: string
}

/**
 * Picks the most sensible default language when the original source is no
 * longer installed (`currentLang` is missing): falls back to the language of
 * the majority of the user's installed library titles, or `'all'`.
 */
export function inferDefaultMigrationLang(
  currentLang: string | null | undefined,
  libraryLangs: readonly (string | null | undefined)[],
): string {
  if (currentLang) return currentLang
  const counts = new Map<string, number>()
  for (const lang of libraryLangs) {
    if (!lang || lang === 'all') continue
    counts.set(lang, (counts.get(lang) ?? 0) + 1)
  }
  let best = 'all'
  let bestCount = 0
  for (const [lang, count] of counts) {
    if (count > bestCount) {
      best = lang
      bestCount = count
    }
  }
  return best
}

/**
 * Filters and orders candidate sources so the user's most-used installed
 * sources are searched in the very first batch.
 */
export function prioritizeMigrationSources<T extends MigrationSource>(
  sources: readonly T[],
  options: {
    currentSourceId?: string | null
    targetLang: string
    sourceUsage: ReadonlyMap<string, number>
    maxSources?: number
  },
): T[] {
  const max = options.maxSources ?? 25
  return sources
    .filter((s) => {
      if (s.id === '0' || s.id === options.currentSourceId) return false
      if (options.targetLang === 'all') return true
      return s.lang === options.targetLang || s.lang === 'all'
    })
    .sort((a, b) => {
      const usageDiff = (options.sourceUsage.get(b.id) ?? 0) - (options.sourceUsage.get(a.id) ?? 0)
      if (usageDiff !== 0) return usageDiff
      return a.displayName.localeCompare(b.displayName)
    })
    .slice(0, max)
}

export interface RankedMigrationCandidate {
  id: number
  title: string
  sourceId: string
  sourceName: string
  tier: Exclude<MatchTier, 'none'>
  score: number
}

/**
 * Merges incoming hits into an existing ranked candidate list, deduplicating by
 * `sourceId:id` and keeping the best matches (and most-used sources) on top.
 */
export function mergeMigrationCandidates(
  existing: readonly RankedMigrationCandidate[],
  incoming: readonly { id: number; title: string; sourceId: string; sourceName: string }[],
  query: string,
  sourceUsage: ReadonlyMap<string, number>,
): RankedMigrationCandidate[] {
  const map = new Map<string, RankedMigrationCandidate>()
  for (const item of existing) {
    map.set(`${item.sourceId}:${item.id}`, item)
  }

  for (const hit of incoming) {
    const match = scoreTitleMatch(query, hit.title)
    if (match.tier === 'none') continue
    const key = `${hit.sourceId}:${hit.id}`
    const prev = map.get(key)
    if (!prev || match.score > prev.score) {
      map.set(key, {
        ...hit,
        tier: match.tier,
        score: match.score,
      })
    }
  }

  return [...map.values()].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    const usageDiff =
      (sourceUsage.get(b.sourceId) ?? 0) - (sourceUsage.get(a.sourceId) ?? 0)
    if (usageDiff !== 0) return usageDiff
    return a.title.localeCompare(b.title)
  })
}
