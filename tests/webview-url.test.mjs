import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { webViewEntryUrl } = await loadUtility('../src/main/webview-url.ts')

test('opens the source directly in Suwayomi WebView without changing the local server path', () => {
  const entry = new URL(webViewEntryUrl('http://127.0.0.1:4567', new URL('https://ar.kenmanga.com/manga/?q=a%20b')))
  assert.equal(entry.origin, 'http://127.0.0.1:4567')
  assert.equal(entry.pathname, '/api/v1/webview')
  assert.equal(entry.hash, '#https://ar.kenmanga.com/manga/?q=a%20b')
})
