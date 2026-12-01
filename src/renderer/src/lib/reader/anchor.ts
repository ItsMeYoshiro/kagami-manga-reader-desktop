/** Fine-grained reading position on this device, complementing Suwayomi's page counter. */
export type ReadingAnchor = {
  chapterId: number
  page: number
  ratio: number
  savedAt: number
}

export function clampRatio(ratio: number): number {
  return Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0
}

const keyFor = (mangaId: number): string => `kagami.reader.anchor.${mangaId}`

export function readLatestAnchor(mangaId: number): ReadingAnchor | null {
  if (!Number.isSafeInteger(mangaId)) return null
  try {
    const stored = localStorage.getItem(keyFor(mangaId))
    if (!stored) return null
    const anchor = JSON.parse(stored) as ReadingAnchor
    if (!Number.isSafeInteger(anchor.chapterId) || anchor.chapterId <= 0 || !Number.isSafeInteger(anchor.page) || anchor.page < 0 ||
        !Number.isFinite(anchor.ratio)) return null
    return { ...anchor, ratio: clampRatio(anchor.ratio) }
  } catch { return null }
}

export function readAnchor(mangaId: number, chapterId: number): ReadingAnchor | null {
  const anchor = readLatestAnchor(mangaId)
  return anchor?.chapterId === chapterId ? anchor : null
}

export function saveAnchor(mangaId: number, chapterId: number, page: number, ratio: number): void {
  if (!Number.isSafeInteger(mangaId) || !Number.isSafeInteger(chapterId) ||
      !Number.isSafeInteger(page) || page < 0) return
  try {
    localStorage.setItem(keyFor(mangaId), JSON.stringify({
      chapterId,
      page,
      ratio: clampRatio(ratio),
      savedAt: Date.now(),
    } satisfies ReadingAnchor))
  } catch { /* localStorage unavailable; the backend page counter still works. */ }
}
