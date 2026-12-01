import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'
const { makeLayout, rowAt, visibleRange, anchorAt, anchorOffset, pageDimensions } = await loadUtility('../src/renderer/src/lib/reader/virtualLayout.ts')
const row = (key, height) => ({ key, height, width: 800 })

test('only a small viewport window is mounted even with thousands of pages', () => {
  const layout = makeLayout(Array.from({length: 10000}, (_, i) => row(String(i), 900)))
  const [start, end] = visibleRange(layout, 4500000, 800)
  assert.ok(end - start <= 6)
  assert.equal(rowAt(layout, 4500000), 5000)
  assert.equal(layout.total, 9000000)
})

test('anchor survives changes in preceding and current image sizes', () => {
  const old = makeLayout([row('a', 300), row('b', 1000)])
  const anchor = anchorAt(old, 550)
  assert.deepEqual(anchor, {key:'b', ratio:0.25})
  const next = makeLayout([row('a', 900), row('b', 1600), row('c', 800)])
  assert.equal(anchorOffset(next, anchor), 1300)
})

test('row lookup respects exact boundaries and empty lists', () => {
  const layout = makeLayout([row('a', 100), row('b', 200)])
  assert.equal(rowAt(layout, 99), 0)
  assert.equal(rowAt(layout, 100), 1)
  assert.equal(rowAt(layout, 999), 1)
  assert.deepEqual(visibleRange(makeLayout([]), 0, 800), [0,0])
})

test('page sizes respect width caps, natural width, and zoom', () => {
  const image = {width: 600, height: 1800}, viewport = {width:1000,height:800}
  assert.deepEqual(pageDimensions(image, viewport, 'width', 'natural', 1), {width:600,height:1800})
  assert.deepEqual(pageDimensions(image, viewport, 'width', '800', 2), {width:1600,height:4800})
  assert.equal(pageDimensions(image, viewport, 'height', 'full', 2).height, 1600)
  assert.deepEqual(pageDimensions(image, viewport, 'original', 'full', 2), {width:1200,height:3600})
})
