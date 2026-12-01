import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { normalizeRepositoryUrl } = await loadUtility('../src/renderer/src/lib/extensions/repositoryUrl.ts')

test('GitHub index links are converted into downloadable URLs', () => {
  assert.equal(
    normalizeRepositoryUrl('https://github.com/keiyoushi/extensions/raw/repo/index.pb'),
    'https://raw.githubusercontent.com/keiyoushi/extensions/repo/index.pb',
  )
  assert.equal(
    normalizeRepositoryUrl('https://github.com/owner/source/blob/main/index.json?raw=1'),
    'https://raw.githubusercontent.com/owner/source/main/index.json',
  )
})

test('accepts a direct HTTPS repository index', () => {
  assert.equal(normalizeRepositoryUrl(' https://example.org/repository/index.pb '), 'https://example.org/repository/index.pb')
  assert.equal(normalizeRepositoryUrl('https://example.org/repo.json'), 'https://example.org/repo.json')
})

test('rejects insecure, malformed or non-index links', () => {
  for (const url of ['http://example.org/index.pb', 'https://user:pass@example.org/index.pb',
    'https://github.com/owner/repository', 'javascript:alert(1)', 'notaurl', '']) {
    assert.throws(() => normalizeRepositoryUrl(url), url)
  }
})
