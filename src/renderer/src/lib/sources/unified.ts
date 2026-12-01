/** Normalize Arabic and Latin titles for grouping; retain the individual source hits. */
export function normalizeMangaTitle(value: string): string {
  return value.normalize('NFKC').toLocaleLowerCase()
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export type SourceHit<T extends { id: number; title: string }> = {
  sourceId: string
  sourceName: string
  manga: T
}

export type TitleGroup<T extends { id: number; title: string }> = {
  key: string
  title: string
  hits: SourceHit<T>[]
}

/** Only exact normalized-title matches are grouped; candidates are never silently substituted. */
export function groupSourceHits<T extends { id: number; title: string }>(hits: SourceHit<T>[]): TitleGroup<T>[] {
  const groups = new Map<string, TitleGroup<T>>()
  for (const hit of hits) {
    const key = normalizeMangaTitle(hit.manga.title) || `id:${hit.sourceId}:${hit.manga.id}`
    let group = groups.get(key)
    if (!group) {
      group = { key, title: hit.manga.title, hits: [] }
      groups.set(key, group)
    }
    if (!group.hits.some((entry) => entry.manga.id === hit.manga.id)) group.hits.push(hit)
  }
  return [...groups.values()].sort((a, b) => b.hits.length - a.hits.length || a.title.localeCompare(b.title))
}

export type ComparableChapter = {
  id: number
  name: string
  chapterNumber: number
  isRead: boolean
  lastPageRead: number
  pageCount?: number
}

/**
 * Compare chapter numbers first. Chapter zero/specials are matched by title
 * only. Never guess by list index: missing chapters could corrupt progress.
 */
export function matchChapterProgress(source: ComparableChapter[], destination: ComparableChapter[]) {
  const used = new Set<number>()
  const matches: { from: ComparableChapter; to: ComparableChapter }[] = []
  for (const from of source) {
    if (!from.isRead && from.lastPageRead <= 0) continue
    const numberValid = Number.isFinite(from.chapterNumber) && from.chapterNumber > 0
    const name = normalizeMangaTitle(from.name)
    const candidates = destination.filter(candidate => {
      const candidateNumberValid = Number.isFinite(candidate.chapterNumber) && candidate.chapterNumber > 0
      if (numberValid && candidateNumberValid) {
        return Math.abs(candidate.chapterNumber - from.chapterNumber) < 0.0001
      }
      return !numberValid && !candidateNumberValid && !!name && name === normalizeMangaTitle(candidate.name)
    })
    // Do not guess between duplicate editions with the same chapter number.
    const exact = candidates.filter(candidate => !!name && name === normalizeMangaTitle(candidate.name))
    const to = candidates.length === 1 ? candidates[0] : exact.length === 1 ? exact[0] : undefined
    if (!to || used.has(to.id)) continue
    used.add(to.id)
    matches.push({ from, to })
  }
  return matches
}
