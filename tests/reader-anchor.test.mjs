import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { clampRatio, readAnchor, readLatestAnchor, saveAnchor } = await loadUtility('../src/renderer/src/lib/reader/anchor.ts')

function withStorage(run) {
  const previous = globalThis.localStorage
  const contents = new Map()
  globalThis.localStorage = {
    getItem: (key) => contents.get(key) ?? null,
    setItem: (key, value) => { contents.set(key, value) },
  }
  try { run(contents) } finally { globalThis.localStorage = previous }
}

test('clamps fractional page position safely', () => {
  assert.equal(clampRatio(-1), 0)
  assert.equal(clampRatio(0.625), 0.625)
  assert.equal(clampRatio(3), 1)
  assert.equal(clampRatio(NaN), 0)
})

test('stores chapter and fractional position and skips other chapters', () => withStorage(() => {
  saveAnchor(11, 42, 9, 0.65)
  assert.equal(readAnchor(11, 42)?.page, 9)
  assert.equal(readAnchor(11, 42)?.ratio, 0.65)
  assert.equal(readAnchor(11, 43), null)
  assert.equal(readAnchor(12, 42), null)
}))

test('rejects invalid anchor contents and page positions', () => withStorage((store) => {
  saveAnchor(11, 42, -5, 0.4)
  assert.equal(store.size, 0)
  store.set('kagami.reader.anchor.11', '{"chapterId":42,"page":-1,"ratio":0.2}')
  assert.equal(readAnchor(11, 42), null)
  store.set('kagami.reader.anchor.11', 'not json')
  assert.equal(readAnchor(11, 42), null)
}))

test('latest local chapter is discoverable even on its first page', () => withStorage(() => {
  saveAnchor(11, 42, 0, 0.4)
  assert.equal(readLatestAnchor(11)?.chapterId, 42)
  assert.equal(readLatestAnchor(11)?.page, 0)
  saveAnchor(11, 43, 0, 0.2)
  assert.equal(readLatestAnchor(11)?.chapterId, 43)
  assert.equal(readAnchor(11, 42), null)
}))
