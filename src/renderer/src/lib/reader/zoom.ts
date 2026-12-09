/**
 * Pure zoom math and keyboard shortcut mapping for the reader.
 *
 * Kept free of React so Node's test runner can exercise bounds, stepping, and
 * key bindings directly.
 */

/**
 * Zoom bounds. Below 1 is deliberate: on a tall page, pulling back to see the
 * whole thing at once is as useful as pushing in on a panel.
 */
export const ZOOM_MIN = 0.5
export const ZOOM_MAX = 4
/** One zoom step. Multiplicative, so each step feels the same at any zoom. */
export const ZOOM_STEP = 1.1

export type ZoomAction = 'in' | 'out' | 'reset'

export const clampZoom = (z: number): number => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z))

/**
 * Steps the current zoom up or down by one multiplicative notch, clamping to
 * `[ZOOM_MIN, ZOOM_MAX]` and snapping back to exact `1` when floating-point
 * drift lands right beside 100% (so the header's zoom pill hides cleanly).
 */
export function stepZoom(current: number, direction: 'in' | 'out'): number {
  const next = clampZoom(current * (direction === 'in' ? ZOOM_STEP : 1 / ZOOM_STEP))
  return Math.abs(next - 1) < 1e-6 ? 1 : next
}

/**
 * Maps a keyboard event to a reader zoom action.
 *
 * Accepts both the browser-standard Ctrl/Cmd combos (preventing Chromium from
 * zooming the whole app chrome) and bare `+` / `=` / `-` / `0` keys for
 * one-handed reading, plus numpad equivalents. Ignores Alt-modified chords.
 */
export function zoomActionForKey(e: {
  key: string
  code?: string
  altKey?: boolean
}): ZoomAction | null {
  if (e.altKey) return null
  if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') return 'in'
  if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') return 'out'
  if (e.key === '0' || e.code === 'Numpad0') return 'reset'
  return null
}
