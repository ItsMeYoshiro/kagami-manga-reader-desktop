import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { isSupportedBackupFile } = await loadUtility('../src/renderer/src/lib/backup/validation.ts')

test('accepts bounded Suwayomi/Mihon backup archives', () => {
  assert.equal(isSupportedBackupFile('library.tachibk', 1024), true)
  assert.equal(isSupportedBackupFile('manga.ZIP', 12_000), true)
})

test('rejects oversized, empty and non-archive payloads', () => {
  assert.equal(isSupportedBackupFile('archive.tachibk', 0), false)
  assert.equal(isSupportedBackupFile('archive.tachibk', 130 * 1024 * 1024), false)
  assert.equal(isSupportedBackupFile('archive.exe', 1024), false)
})
