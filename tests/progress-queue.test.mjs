import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'
const { createProgressQueue } = await loadUtility('../src/renderer/src/lib/reader/progressQueue.ts')

test('same chapter writes cannot overtake each other, other chapters can proceed', async () => {
  const enqueue = createProgressQueue()
  let release
  const blocked = new Promise(resolve => { release = resolve })
  const order = []
  const a = enqueue({id: 1, page: 2}, async () => { await blocked; order.push('old') })
  const b = enqueue({id: 1, page: 8}, async () => { order.push('new') })
  await enqueue({id: 2, page: 1}, async () => { order.push('other') })
  assert.deepEqual(order, ['other'])
  release()
  await Promise.all([a, b])
  assert.deepEqual(order, ['other', 'old', 'new'])
})

test('a failed save does not block the next write', async () => {
  const enqueue = createProgressQueue()
  const failed = enqueue({id: 1}, async () => { throw new Error('offline') })
  const next = enqueue({id: 1}, async () => 'saved')
  await assert.rejects(failed, /offline/)
  assert.equal(await next, 'saved')
})
