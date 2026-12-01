import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { evaluateSourceCheck } = await loadUtility('../src/renderer/src/lib/sources/check.ts')

test('source check only succeeds on a successful extension query', () => {
  assert.equal(evaluateSourceCheck({ isSuccess: true, data: { fetchSourceManga: { mangas: [] } } }), 'ok')
  assert.equal(evaluateSourceCheck({ isError: true, error: new Error('403') }), 'failed')
  assert.equal(evaluateSourceCheck(undefined), 'unknown')
  assert.equal(evaluateSourceCheck({ status: 200 }), 'unknown')
})
