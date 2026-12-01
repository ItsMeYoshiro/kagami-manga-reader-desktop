export type PerformanceMode = 'low' | 'balanced' | 'fast'
export type PerformanceProfile = { ahead: number; behind: number; overscan: number; chapterAhead: number; extraPages: number; pixelBudget: number }
export const PROFILES: Record<PerformanceMode, PerformanceProfile> = {
  low: { ahead: 1, behind: 0, overscan: 400, chapterAhead: 400, extraPages: 2, pixelBudget: 8_000_000 },
  balanced: { ahead: 3, behind: 1, overscan: 1400, chapterAhead: 1200, extraPages: 6, pixelBudget: 24_000_000 },
  fast: { ahead: 5, behind: 2, overscan: 2400, chapterAhead: 2200, extraPages: 10, pixelBudget: 48_000_000 },
}
export function normalizePerformanceMode(value: unknown): PerformanceMode {
  return value === 'low' || value === 'fast' ? value : 'balanced'
}
export function preloadUrls(pages: string[], index: number, profile: PerformanceProfile): string[] {
  const urls = new Set<string>()
  for (let step = 1; step <= profile.ahead; step++) if (pages[index + step] && pages[index + step] !== pages[index]) urls.add(pages[index + step])
  for (let step = 1; step <= profile.behind; step++) if (pages[index - step] && pages[index - step] !== pages[index]) urls.add(pages[index - step])
  return [...urls]
}
export function reconcilePreloads<T>(active: Map<string, T>, desired: string[], create: (url: string) => T, dispose: (item: T) => void): void {
  const wanted = new Set(desired)
  for (const [url, item] of active) if (!wanted.has(url)) { dispose(item); active.delete(url) }
  for (const url of wanted) if (!active.has(url)) active.set(url, create(url))
}
