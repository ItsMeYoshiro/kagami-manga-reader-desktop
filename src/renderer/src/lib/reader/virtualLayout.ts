export type Dimensions = { width: number; height: number }
export type VirtualRow = { key: string; height: number; width: number }
export type Layout<T extends VirtualRow> = { rows: T[]; offsets: number[]; total: number; byKey: Map<string, number> }

export function pageDimensions(natural: Dimensions | undefined, viewport: Dimensions, fit: 'width' | 'height' | 'original', maxWidth: string, zoom: number): Dimensions {
  const w = Math.max(1, viewport.width), h = Math.max(1, viewport.height)
  if (!natural || natural.width <= 0 || natural.height <= 0) return { width: w, height: Math.max(120, h * 0.85) * zoom }
  if (fit === 'height') {
    const scale = Math.min(w / natural.width, h / natural.height) * zoom
    return { width: natural.width * scale, height: h * zoom }
  }
  const cap = maxWidth === 'natural' ? natural.width : maxWidth === 'full' ? Infinity : Number(maxWidth)
  const width = (fit === 'original' ? natural.width : Math.min(w, cap)) * zoom
  return { width: Math.max(1, width), height: Math.max(1, natural.height * width / natural.width) }
}

export function makeLayout<T extends VirtualRow>(rows: T[]): Layout<T> {
  const offsets = [0]
  const byKey = new Map<string, number>()
  rows.forEach((row, index) => {
    byKey.set(row.key, index)
    offsets.push(offsets[index] + Math.max(1, row.height))
  })
  return { rows, offsets, total: offsets[offsets.length - 1], byKey }
}

/** Binary search, O(log n), independent of how many chapters were loaded. */
export function rowAt<T extends VirtualRow>(layout: Layout<T>, y: number): number {
  if (!layout.rows.length) return -1
  let low = 0, high = layout.rows.length - 1
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    if (layout.offsets[mid + 1] <= y) low = mid + 1
    else high = mid
  }
  return low
}

export function visibleRange<T extends VirtualRow>(layout: Layout<T>, top: number, height: number, overscan = 1400): [number, number] {
  if (!layout.rows.length) return [0, 0]
  return [rowAt(layout, Math.max(0, top - overscan)), rowAt(layout, top + height + overscan) + 1]
}

export function anchorAt<T extends VirtualRow>(layout: Layout<T>, y: number): { key: string; ratio: number } | null {
  const i = rowAt(layout, y)
  if (i < 0) return null
  return { key: layout.rows[i].key, ratio: Math.max(0, Math.min(1, (y - layout.offsets[i]) / Math.max(1, layout.rows[i].height))) }
}

export function anchorOffset<T extends VirtualRow>(layout: Layout<T>, anchor: { key: string; ratio: number }): number | null {
  const i = layout.byKey.get(anchor.key)
  return i === undefined ? null : layout.offsets[i] + layout.rows[i].height * anchor.ratio
}

/** Keep all on-screen rows, then budget speculative decoded pixels. */
export function budgetedRange<T extends VirtualRow>(layout: Layout<T>, top: number, height: number, profile: {overscan: number; extraPages: number; pixelBudget: number}, cost: (row: T) => number): [number, number] {
  const [lo, hi] = visibleRange(layout, top, height, 0)
  const [outerLo, outerHi] = visibleRange(layout, top, height, profile.overscan)
  let start = lo, end = hi, remaining = profile.pixelBudget, count = 0
  while (count < profile.extraPages && (start > outerLo || end < outerHi)) {
    const forward = end < outerHi && (start <= outerLo || layout.offsets[end] - (top + height) <= top - layout.offsets[start])
    const i = forward ? end : start - 1
    const pixels = Math.max(0, cost(layout.rows[i]))
    if (pixels > remaining) break
    remaining -= pixels
    if (forward) end++; else start--
    count++
  }
  return [start,end]
}
