/**
 * A lazy-loaded page can grow or shrink long after the reader has passed it.
 * Preserve the visible artwork by compensating only when that whole page was
 * already above the viewport. Resizing the page currently being read must not
 * cause a forced scroll.
 */
export function correctionForPageResize(
  previousHeight: number,
  nextHeight: number,
  pageTop: number,
  viewportTop: number,
): number {
  if (![previousHeight, nextHeight, pageTop, viewportTop].every(Number.isFinite) ||
      previousHeight <= 0 || nextHeight <= 0) return 0
  if (pageTop + previousHeight > viewportTop + 1) return 0
  return nextHeight - previousHeight
}
