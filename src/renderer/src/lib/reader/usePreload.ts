import { useEffect, useRef } from 'react'
import { preloadUrls, reconcilePreloads, type PerformanceProfile } from './performance'
type WarmImage = { image: HTMLImageElement; settled: boolean }
function dispose(item: WarmImage): void {
  item.image.onload = null
  item.image.onerror = null
  if (!item.settled) item.image.removeAttribute('src')
}
function warm(url: string): WarmImage {
  const image = new Image()
  const item = { image, settled: false }
  const done = () => { item.settled = true; image.onload = null; image.onerror = null }
  image.onload = done
  image.onerror = done
  image.decoding = 'async'
  image.fetchPriority = 'low'
  image.src = url
  return item
}
/** Keep a bounded neighbour window; reuse overlapping requests. */
export function usePreload(pages: string[], index: number, profile: PerformanceProfile): void {
  const active = useRef(new Map<string, WarmImage>())
  useEffect(() => {
    const sync = () => reconcilePreloads(active.current, document.hidden ? [] : preloadUrls(pages, index, profile), warm, dispose)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [pages, index, profile])
  useEffect(() => () => reconcilePreloads(active.current, [], warm, dispose), [])
}
