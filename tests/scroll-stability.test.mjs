import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { correctionForPageResize } = await loadUtility('../src/renderer/src/lib/reader/scrollStability.ts')

test('holds scroll position when an already passed image finishes loading', () => {
  assert.equal(correctionForPageResize(400, 1900, -700, 0), 1500)
  assert.equal(correctionForPageResize(1900, 400, -2500, 0), -1500)
})

test('does not push the reader when the visible/current image resizes', () => {
  assert.equal(correctionForPageResize(400, 1900, -100, 0), 0)
  assert.equal(correctionForPageResize(400, 1900, 20, 0), 0)
  assert.equal(correctionForPageResize(400, 1900, -401, 0), 1500)
})

test('ignores invalid or zero-sized placeholder measurements', () => {
  assert.equal(correctionForPageResize(0, 1700, -500, 0), 0)
  assert.equal(correctionForPageResize(400, Number.NaN, -700, 0), 0)
})
