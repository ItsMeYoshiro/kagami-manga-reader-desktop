import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { isSolverReadyResponse, mayAutoConfigureSolver, solverProcessEnv } = await loadUtility('../src/main/solver/policy.ts')

test('the service probe requires a solver identity, not just a listener on port 8191', () => {
  assert.equal(isSolverReadyResponse('{"msg":"FlareSolverr is ready!"}'), true)
  assert.equal(isSolverReadyResponse('{"msg":"Byparr is ready!"}'), true)
  assert.equal(isSolverReadyResponse('Not Found'), false)
  assert.equal(isSolverReadyResponse('{"hello":"world"}'), false)
})

test('only the default loopback solver may be configured automatically', () => {
  assert.equal(mayAutoConfigureSolver(null), true)
  assert.equal(mayAutoConfigureSolver('http://localhost:8191'), true)
  assert.equal(mayAutoConfigureSolver('http://127.0.0.1:8191/'), true)
  assert.equal(mayAutoConfigureSolver('http://[::1]:8191'), true)
  assert.equal(mayAutoConfigureSolver('http://remote.example.com:8191'), false)
  assert.equal(mayAutoConfigureSolver('https://127.0.0.1:8191'), false)
  assert.equal(mayAutoConfigureSolver('http://127.0.0.1:9999'), false)
  assert.equal(mayAutoConfigureSolver('http://127.0.0.1:8191/secret'), false)
})

test('bundled solver binds to loopback and leaves the original environment intact', () => {
  const original = { HOST: '0.0.0.0', PORT: '1234', HOME: 'keep', LOG_LEVEL: 'debug' }
  const env = solverProcessEnv(original)
  assert.equal(env.HOST, '127.0.0.1')
  assert.equal(env.PORT, '8191')
  assert.equal(env.HEADLESS, 'true')
  assert.equal(env.HOME, 'keep')
  assert.equal(original.PORT, '1234')
})
