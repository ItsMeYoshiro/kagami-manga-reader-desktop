import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { ZOOM_MIN, ZOOM_MAX, clampZoom, stepZoom, zoomActionForKey } = await loadUtility(
  '../src/renderer/src/lib/reader/zoom.ts',
)

test('stepZoom steps smoothly within bounds and snaps back to exact 100%', () => {
  const up = stepZoom(1, 'in')
  assert.ok(up > 1)
  assert.equal(stepZoom(up, 'out'), 1)

  const down = stepZoom(1, 'out')
  assert.ok(down < 1)
  assert.equal(stepZoom(down, 'in'), 1)

  assert.equal(clampZoom(0.1), ZOOM_MIN)
  assert.equal(clampZoom(99), ZOOM_MAX)
  assert.equal(stepZoom(ZOOM_MAX, 'in'), ZOOM_MAX)
  assert.equal(stepZoom(ZOOM_MIN, 'out'), ZOOM_MIN)
})

test('zoomActionForKey maps standard, numpad, and Ctrl/Cmd zoom shortcuts while ignoring Alt', () => {
  assert.equal(zoomActionForKey({ key: '+', ctrlKey: true }), 'in')
  assert.equal(zoomActionForKey({ key: '=', ctrlKey: true }), 'in')
  assert.equal(zoomActionForKey({ key: '+', code: 'NumpadAdd' }), 'in')
  assert.equal(zoomActionForKey({ key: '=' }), 'in')

  assert.equal(zoomActionForKey({ key: '-', ctrlKey: true }), 'out')
  assert.equal(zoomActionForKey({ key: '_', ctrlKey: true }), 'out')
  assert.equal(zoomActionForKey({ key: '-', code: 'NumpadSubtract' }), 'out')
  assert.equal(zoomActionForKey({ key: '-' }), 'out')

  assert.equal(zoomActionForKey({ key: '0', ctrlKey: true }), 'reset')
  assert.equal(zoomActionForKey({ key: '0', metaKey: true }), 'reset')
  assert.equal(zoomActionForKey({ key: '0', code: 'Numpad0' }), 'reset')
  assert.equal(zoomActionForKey({ key: '0' }), 'reset')

  assert.equal(zoomActionForKey({ key: '+', altKey: true }), null)
  assert.equal(zoomActionForKey({ key: 'ArrowRight' }), null)
})
