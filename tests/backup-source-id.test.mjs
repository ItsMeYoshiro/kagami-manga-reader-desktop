import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { deriveMihonSourceId, matchExtensionsBySourceId } = await loadUtility(
  '../src/renderer/src/lib/backup/sourceId.ts',
)

test('deriveMihonSourceId matches real Mihon/Suwayomi source IDs', () => {
  assert.equal(deriveMihonSourceId('Asura Scans', 'en', 1), '6247824327199706550')
  assert.equal(deriveMihonSourceId('Flame Comics', 'en', 2), '8531542650987673943')
  assert.equal(deriveMihonSourceId('Madara Scans', 'en', 1), '9025563662441338944')
  assert.equal(deriveMihonSourceId('Weeb Central', 'en', 1), '2131019126180322627')
  assert.equal(deriveMihonSourceId('MangaDex', 'en', 1), '2499283573021220255')
})

test('matchExtensionsBySourceId finds uninstalled catalog extensions across versionIds and skips installed ones', () => {
  const extensions = [
    { name: 'Asura Scans', lang: 'en', isInstalled: false },
    { name: 'Flame Comics', lang: 'en', isInstalled: false },
    { name: 'Weeb Central', lang: 'en', isInstalled: true },
    { name: 'MangaDex', lang: 'all', isInstalled: false },
  ]

  const found = matchExtensionsBySourceId(
    extensions,
    new Set(['6247824327199706550', '8531542650987673943', '2131019126180322627', '2499283573021220255']),
  )

  assert.equal(found.get('6247824327199706550')?.name, 'Asura Scans')
  assert.equal(found.get('8531542650987673943')?.name, 'Flame Comics')
  assert.equal(found.get('2499283573021220255')?.name, 'MangaDex')
  assert.equal(found.get('2131019126180322627'), undefined)
  assert.equal(matchExtensionsBySourceId(extensions, new Set()).size, 0)
})
