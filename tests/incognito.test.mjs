import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const {
  DEFAULT_INCOGNITO_STATE,
  sanitizeIncognitoState,
  serializeIncognitoState,
  isIncognitoForSource,
  setGlobalIncognito,
  toggleSourceIncognito,
  clearSourceIncognito,
} = await loadUtility('../src/renderer/src/lib/incognitoRules.ts')

test('sanitizeIncognitoState resets global to false on launch and deduplicates source IDs', () => {
  assert.deepEqual(sanitizeIncognitoState(null), DEFAULT_INCOGNITO_STATE)
  assert.deepEqual(sanitizeIncognitoState('bad'), DEFAULT_INCOGNITO_STATE)
  assert.deepEqual(
    sanitizeIncognitoState({ global: true, sourceIds: ['123', ' 123 ', '', 456, '789'] }),
    { global: false, sourceIds: ['123', '789'] },
  )
  assert.deepEqual(serializeIncognitoState({ global: true, sourceIds: ['123', '789'] }), {
    sourceIds: ['123', '789'],
  })
})

test('global and per-source incognito operate independently and combine cleanly', () => {
  let state = DEFAULT_INCOGNITO_STATE
  assert.equal(isIncognitoForSource(state, '100'), false)

  // Enabling per-source pauses only that source.
  state = toggleSourceIncognito(state, '100')
  assert.equal(isIncognitoForSource(state, '100'), true)
  assert.equal(isIncognitoForSource(state, '200'), false)
  assert.equal(isIncognitoForSource(state, null), false)

  // Enabling global pauses every source while preserving the per-source list.
  state = setGlobalIncognito(state, true)
  assert.equal(isIncognitoForSource(state, '200'), true)
  assert.equal(isIncognitoForSource(state, null), true)

  // Disabling global keeps per-source incognito intact.
  state = setGlobalIncognito(state, false)
  assert.equal(isIncognitoForSource(state, '100'), true)
  assert.equal(isIncognitoForSource(state, '200'), false)

  // Toggling off the source or clearing restores tracking for it.
  state = toggleSourceIncognito(state, '100')
  assert.equal(isIncognitoForSource(state, '100'), false)

  state = toggleSourceIncognito(toggleSourceIncognito(state, '100'), '200')
  state = clearSourceIncognito(state)
  assert.deepEqual(state.sourceIds, [])
})
