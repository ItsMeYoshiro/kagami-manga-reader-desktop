import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { newestPreview, previewIsNewer } = await loadUtility('../src/main/update-version.ts')

test('only offers real preview installers, not empty or unrelated releases', () => {
  const releases = [
    { tag_name: 'preview-aaaaaaaaaaaa', prerelease: true, html_url: 'invalid', assets: [] },
    { tag_name: 'preview-bbbbbbbbbbbb', prerelease: true, html_url: 'valid', assets: [{ name: 'Kagami-0.1.5-x64.exe' }] },
  ]
  assert.equal(newestPreview(releases)?.html_url, 'valid')
})

test('does not nag a user about the build already installed', () => {
  assert.equal(previewIsNewer('preview-abcdef012345', 'abcdef0123459876', undefined, undefined), false)
  assert.equal(previewIsNewer('preview-abcdef012345', 'bbbbbb987654', '2026-12-02', '2026-12-01'), false)
  assert.equal(previewIsNewer('preview-abcdef012345', 'bbbbbb987654', '2026-12-01', '2026-12-02'), true)
})
