import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const oauth = await loadUtility('../src/shared/trackerOAuth.ts')
const fmt = await loadUtility('../src/renderer/src/lib/trackers/format.ts')

test('isSafeHttpsUrl accepts HTTPS tracker URLs and rejects unsafe schemes', () => {
  assert.equal(oauth.isSafeHttpsUrl('https://myanimelist.net/v1/oauth2/authorize?client_id=1'), true)
  assert.equal(oauth.isSafeHttpsUrl('https://anilist.co/api/v2/oauth/authorize?client_id=1'), true)
  assert.equal(oauth.isSafeHttpsUrl('http://localhost:4567/evil'), false)
  assert.equal(oauth.isSafeHttpsUrl('javascript:alert(1)'), false)
  assert.equal(oauth.isSafeHttpsUrl('file:///etc/passwd'), false)
  assert.equal(oauth.isSafeHttpsUrl(''), false)
  assert.equal(oauth.isSafeHttpsUrl(null), false)
})

test('buildTrackerOAuthUrl appends JSON state without clobbering PKCE parameters', () => {
  const authUrl =
    'https://myanimelist.net/v1/oauth2/authorize?client_id=abc&code_challenge=xyz&response_type=code'
  const built = oauth.buildTrackerOAuthUrl(authUrl, {
    redirectUrl: 'http://127.0.0.1:41234/tracker/oauth',
    clientName: 'Kagami',
    trackerId: 1,
    nonce: 'deadbeef',
  })
  const parsed = new URL(built)
  assert.equal(parsed.searchParams.get('client_id'), 'abc')
  assert.equal(parsed.searchParams.get('code_challenge'), 'xyz')
  assert.deepEqual(JSON.parse(parsed.searchParams.get('state')), {
    redirectUrl: 'http://127.0.0.1:41234/tracker/oauth',
    clientName: 'Kagami',
    trackerId: 1,
    nonce: 'deadbeef',
  })

  assert.throws(() =>
    oauth.buildTrackerOAuthUrl('http://insecure.example/oauth', {
      redirectUrl: 'http://127.0.0.1:1/tracker/oauth',
      clientName: 'Kagami',
      trackerId: 1,
      nonce: 'n',
    }),
  )
})

test('verifyTrackerOAuthCallback enforces CSRF nonce and payload checks across query and hash grants', () => {
  const state = encodeURIComponent(JSON.stringify({ redirectUrl: 'http://127.0.0.1:9999/tracker/oauth', trackerId: 1, nonce: 'secret123' }))

  // Authorization-code grant (MAL, Shikimori, Bangumi)
  assert.deepEqual(
    oauth.verifyTrackerOAuthCallback(
      `http://127.0.0.1:9999/tracker/oauth?code=tok&state=${state}`,
      'secret123',
    ),
    { ok: true },
  )

  // Implicit grant rewritten from hash to query by suwayomi.org/tracker-oauth (AniList)
  assert.deepEqual(
    oauth.verifyTrackerOAuthCallback(
      `http://127.0.0.1:9999/tracker/oauth?access_token=al_tok&token_type=Bearer&state=${state}`,
      'secret123',
    ),
    { ok: true },
  )

  // Direct hash fragment grant
  assert.deepEqual(
    oauth.verifyTrackerOAuthCallback(
      `http://127.0.0.1:9999/tracker/oauth#access_token=al_tok&state=${state}`,
      'secret123',
    ),
    { ok: true },
  )

  // Nonce mismatch or missing state rejected
  assert.deepEqual(
    oauth.verifyTrackerOAuthCallback(
      `http://127.0.0.1:9999/tracker/oauth?code=tok&state=${state}`,
      'wrong',
    ),
    { ok: false, reason: 'nonce_mismatch' },
  )
  assert.deepEqual(
    oauth.verifyTrackerOAuthCallback('http://127.0.0.1:9999/tracker/oauth?code=tok', 'secret123'),
    { ok: false, reason: 'nonce_mismatch' },
  )

  // OAuth error reported cleanly without leaking secrets
  assert.deepEqual(
    oauth.verifyTrackerOAuthCallback(
      `http://127.0.0.1:9999/tracker/oauth?error=access_denied&error_description=Cancelled&state=${state}`,
      'secret123',
    ),
    { ok: false, reason: 'oauth_error', error: 'access_denied: Cancelled' },
  )

  // Missing code/access_token rejected
  assert.deepEqual(
    oauth.verifyTrackerOAuthCallback(
      `http://127.0.0.1:9999/tracker/oauth?state=${state}`,
      'secret123',
    ),
    { ok: false, reason: 'missing_token' },
  )
})

test('normalizeManualCallbackUrl accepts valid pasted OAuth URLs and rejects noise', () => {
  assert.equal(
    oauth.normalizeManualCallbackUrl('  https://suwayomi.org/tracker-oauth?code=abc123  '),
    'https://suwayomi.org/tracker-oauth?code=abc123',
  )
  assert.equal(
    oauth.normalizeManualCallbackUrl('https://suwayomi.org/tracker-oauth#access_token=xyz'),
    'https://suwayomi.org/tracker-oauth#access_token=xyz',
  )
  assert.equal(oauth.normalizeManualCallbackUrl('https://suwayomi.org/tracker-oauth'), null)
  assert.equal(oauth.normalizeManualCallbackUrl('javascript:alert(1)?code=1'), null)
  assert.equal(oauth.normalizeManualCallbackUrl('not a url'), null)
})

test('reading dates round-trip between UTC YYYY-MM-DD and Suwayomi LongString epoch ms', () => {
  const ms = fmt.dateInputToEpochMs('2026-12-07')
  assert.equal(ms, String(Date.UTC(2026, 11, 7)))
  assert.equal(fmt.epochMsToDateInput(ms), '2026-12-07')
  assert.equal(fmt.epochMsToDateInput('0'), '')
  assert.equal(fmt.epochMsToDateInput(null), '')
  assert.equal(fmt.dateInputToEpochMs(''), '0')
  assert.equal(fmt.dateInputToEpochMs('2026-02-31'), '0')
  assert.equal(fmt.dateInputToEpochMs('bad'), '0')
})

test('chapter progress parsing handles decimals and rejects invalid numbers', () => {
  assert.equal(fmt.parseChapterInput('12'), 12)
  assert.equal(fmt.parseChapterInput('12.5'), 12.5)
  assert.equal(fmt.parseChapterInput('12,5'), 12.5)
  assert.equal(fmt.parseChapterInput('0'), 0)
  assert.equal(fmt.parseChapterInput('-1'), null)
  assert.equal(fmt.parseChapterInput(''), null)
  assert.equal(fmt.parseChapterInput('abc'), null)
  assert.equal(fmt.formatChapterProgress(12.5, 100), '12.5 / 100')
  assert.equal(fmt.formatChapterProgress(7, 0), '7')
})

test('trackerStatusKey maps common server status names and falls back to null for unknown ones', () => {
  assert.equal(fmt.trackerStatusKey('Reading'), 'tracking.status.reading')
  assert.equal(fmt.trackerStatusKey('Completed'), 'tracking.status.completed')
  assert.equal(fmt.trackerStatusKey('Complete'), 'tracking.status.completed')
  assert.equal(fmt.trackerStatusKey('On hold'), 'tracking.status.onHold')
  assert.equal(fmt.trackerStatusKey('On-Hold'), 'tracking.status.onHold')
  assert.equal(fmt.trackerStatusKey('Paused'), 'tracking.status.paused')
  assert.equal(fmt.trackerStatusKey('Dropped'), 'tracking.status.dropped')
  assert.equal(fmt.trackerStatusKey('Plan to read'), 'tracking.status.planToRead')
  assert.equal(fmt.trackerStatusKey('PLAN_TO_READ'), 'tracking.status.planToRead')
  assert.equal(fmt.trackerStatusKey('Planning'), 'tracking.status.planToRead')
  assert.equal(fmt.trackerStatusKey('Rereading'), 'tracking.status.rereading')
  assert.equal(fmt.trackerStatusKey('Re-reading'), 'tracking.status.rereading')
  assert.equal(fmt.trackerStatusKey('Repeating'), 'tracking.status.rereading')
  assert.equal(fmt.trackerStatusKey('Custom list'), null)
  assert.equal(fmt.trackerStatusKey(''), null)
  assert.equal(fmt.trackerStatusKey(null), null)
})
