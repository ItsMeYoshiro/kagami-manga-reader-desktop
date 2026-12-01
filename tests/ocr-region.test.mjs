import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { isValidCaptureRegion } = await loadUtility('../src/main/ocr-region.ts')

test('accepts bounded reader viewport screenshots only', () => {
  assert.equal(isValidCaptureRegion({ x: 0, y: 100, width: 800, height: 700 }, 1200, 900), true)
  assert.equal(isValidCaptureRegion({ x: 0, y: 100, width: 800, height: 1000 }, 1200, 900), false)
  assert.equal(isValidCaptureRegion({ x: 0, y: 0, width: 9000, height: 9000 }, 1200, 900), false)
  assert.equal(isValidCaptureRegion({ x: -10, y: 0, width: 100, height: 100 }, 1200, 900), false)
  assert.equal(isValidCaptureRegion({ x: NaN, y: 0, width: 100, height: 100 }, 1200, 900), false)
})
