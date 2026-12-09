import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const u = await loadUtility('../src/renderer/src/lib/chapters/update.ts')

test('epochSecondsToMillis scales Suwayomi epoch-second timestamps and preserves milliseconds', () => {
  assert.equal(u.epochSecondsToMillis('1765282000'), '1765282000000')
  assert.equal(u.epochSecondsToMillis('1765282000000'), '1765282000000')
  assert.equal(u.epochSecondsToMillis('0'), null)
  assert.equal(u.epochSecondsToMillis(''), null)
  assert.equal(u.epochSecondsToMillis(null), null)
  assert.equal(u.epochSecondsToMillis(undefined), null)
  assert.equal(u.epochSecondsToMillis('not-a-number'), null)
})

test('countAddedChapters counts only chapter IDs not present before the refresh', () => {
  const before = new Set([10, 11, 12])
  assert.equal(u.countAddedChapters(before, [{ id: 10 }, { id: 11 }, { id: 12 }]), 0)
  assert.equal(
    u.countAddedChapters(before, [{ id: 10 }, { id: 11 }, { id: 12 }, { id: 13 }, { id: 14 }]),
    2,
  )
  // Removed or reordered chapters never produce negative counts.
  assert.equal(u.countAddedChapters(before, [{ id: 12 }, { id: 10 }]), 0)
  assert.equal(u.countAddedChapters(new Set(), [{ id: 1 }, { id: 2 }]), 2)
})

test('isAbortError detects direct and wrapped AbortError rejections', () => {
  const direct = new DOMException('Aborted', 'AbortError')
  assert.equal(u.isAbortError(direct), true)
  assert.equal(u.isAbortError({ name: 'AbortError' }), true)
  assert.equal(u.isAbortError({ name: 'ClientError', cause: { name: 'AbortError' } }), true)
  assert.equal(u.isAbortError(new Error('Network failed')), false)
  assert.equal(u.isAbortError(null), false)
})
