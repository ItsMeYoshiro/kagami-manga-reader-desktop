import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { diagnoseSourceFailure } = await loadUtility('../src/renderer/src/lib/sources/diagnose.ts')

test('distinguishes rate limiting, missing solver, Cloudflare, and ordinary failures', () => {
  assert.equal(diagnoseSourceFailure(new Error('HTTP 429 too many requests')), 'rateLimit')
  assert.equal(diagnoseSourceFailure(new Error('Failed to connect to localhost:8191 FlareSolverr')), 'solverMissing')
  assert.equal(diagnoseSourceFailure(new Error('Cloudflare bypass currently disabled')), 'challengeDisabled')
  assert.equal(diagnoseSourceFailure(new Error('HTTP 403 captcha_required')), 'challenge')
  assert.equal(diagnoseSourceFailure(new Error('ENOTFOUND example.com')), 'network')
  assert.equal(diagnoseSourceFailure(new Error('Invalid chapter data')), 'other')
})
