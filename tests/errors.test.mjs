import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { cleanServerError, isNoChaptersError } = await loadUtility('../src/renderer/src/lib/errors.ts')

test('cleanServerError strips graphql-request JSON blobs and Suwayomi Java prefixes', () => {
  const wrapped = new Error(
    'No chapters found: {"response":{"data":{"fetchMangaAndChapters":{"manga":{"id":753,"initialized":true}}},"errors":[{"message":"No chapters found"}],"status":200},"request":{"query":"mutation FetchMangaAndChapters($id: Int!) { ... }","variables":{"id":753}}}',
  )
  assert.equal(cleanServerError(wrapped), 'No chapters found')

  const clientError = Object.assign(new Error('No chapters found: {"response":{...}}'), {
    response: {
      errors: [
        {
          message:
            'Exception while fetching data (/fetchMangaAndChapters) : HTTP error 403\n\tat eu.kanade.tachiyomi.network.OkHttpExtensionsKt.awaitSuccess(OkHttpExtensions.kt:12)',
        },
      ],
    },
  })
  assert.equal(cleanServerError(clientError), 'HTTP error 403')
  assert.equal(cleanServerError(null), '')
})

test('isNoChaptersError matches Suwayomi no-chapters responses without catching unrelated errors', () => {
  const mangadexClientError = Object.assign(
    new Error('No chapters found: {"response":{"errors":[{"message":"No chapters found"}]}}'),
    {
      response: {
        data: { fetchMangaAndChapters: { manga: { id: 753, initialized: true } } },
        errors: [{ message: 'No chapters found' }],
      },
    },
  )
  assert.equal(isNoChaptersError(mangadexClientError), true)
  assert.equal(
    isNoChaptersError(
      new Error('Exception while fetching data (/fetchMangaAndChapters) : No chapters found'),
    ),
    true,
  )
  assert.equal(isNoChaptersError(new Error('HTTP error 403')), false)
  assert.equal(isNoChaptersError(new Error('Failed to fetch')), false)
})
