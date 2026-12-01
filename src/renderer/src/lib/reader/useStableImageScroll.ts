import { useLayoutEffect, type RefObject } from 'react'
import { correctionForPageResize } from './scrollStability'

/**
 * Prevent asynchronous image loads/unloads above the viewport from moving the
 * manga under the reader. Native scroll anchoring varies across Chromium
 * versions when images are virtualized, so this observer is the single owner
 * of resize compensation for continuous reading.
 */
export function useStableImageScroll(
  rootRef: RefObject<HTMLDivElement | null>,
  contentsKey: unknown,
): void {
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root || typeof ResizeObserver === 'undefined') return
    const previousHeights = new WeakMap<Element, number>()
    const pages = root.querySelectorAll<HTMLElement>('[data-chapter][data-index]')
    const originalAnchoring = root.style.getPropertyValue('overflow-anchor')
    root.style.setProperty('overflow-anchor', 'none')

    const observer = new ResizeObserver((entries) => {
      const top = root.getBoundingClientRect().top
      let correction = 0
      for (const entry of entries) {
        const element = entry.target as HTMLElement
        const height = entry.borderBoxSize?.[0]?.blockSize ?? element.getBoundingClientRect().height
        const previous = previousHeights.get(element)
        if (previous !== undefined && height !== previous) {
          correction += correctionForPageResize(previous, height, element.getBoundingClientRect().top, top)
        }
        previousHeights.set(element, height)
      }
      if (correction !== 0) root.scrollTop += correction
    })

    for (const page of pages) {
      previousHeights.set(page, page.getBoundingClientRect().height)
      observer.observe(page)
    }
    return () => {
      observer.disconnect()
      if (originalAnchoring) root.style.setProperty('overflow-anchor', originalAnchoring)
      else root.style.removeProperty('overflow-anchor')
    }
  }, [rootRef, contentsKey])
}
