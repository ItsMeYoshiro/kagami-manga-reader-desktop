import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const m = await loadUtility('../src/renderer/src/lib/sources/migrationMatch.ts')

test('scoreTitleMatch handles edition tags, articles, punctuation, and diacritics as exact matches', () => {
  assert.equal(
    m.scoreTitleMatch(
      'The Return of The Disaster-Class Hero',
      'Return of the Disaster Class Hero (Official)',
    ).tier,
    'exact',
  )
  assert.equal(
    m.scoreTitleMatch('Solo Max-Level Newbie', 'Solo Max Level Newbie [Colored]').tier,
    'exact',
  )
  assert.equal(m.scoreTitleMatch('Pokémon Adventures', 'Pokemon Adventures').tier, 'exact')
  assert.equal(m.scoreTitleMatch('إنسان', 'انسان').tier, 'exact')
})

test('scoreTitleMatch catches subtitle variations while rejecting short-substring false positives', () => {
  const orv = m.scoreTitleMatch("Omniscient Reader's Viewpoint", 'Omniscient Reader')
  assert.ok(orv.tier === 'strong' || orv.tier === 'partial')

  const pickMeUp = m.scoreTitleMatch('Pick Me Up, Infinite Gacha', 'Pick Me Up!')
  assert.ok(pickMeUp.tier === 'strong' || pickMeUp.tier === 'partial')

  // One-word title matching a longer edition stays visible as a low partial.
  const blameEdition = m.scoreTitleMatch('Blame!', 'Blame! Master Edition')
  assert.equal(blameEdition.tier, 'partial')

  // Sequels / spin-offs with conflicting numbers must not rank as strong (or match).
  assert.equal(m.scoreTitleMatch('20th Century Boys', '21st Century Boys').tier, 'none')
  assert.equal(m.scoreTitleMatch('Kaiju No. 8', 'Kaiju No. 9').tier, 'none')

  // Short-substring false positives must be rejected.
  assert.equal(m.scoreTitleMatch('The Return of The Disaster-Class Hero', 'Hero').tier, 'none')
  assert.equal(m.scoreTitleMatch('The Return of The Disaster-Class Hero', 'Return').tier, 'none')
  assert.equal(m.scoreTitleMatch('Solo Leveling', 'Solo').tier, 'none')
  assert.equal(m.scoreTitleMatch('Solo Leveling', 'Solo Farming in the Tower').tier, 'none')
})

test('extractFallbackQuery suggests clean core titles for subtitled manga and null otherwise', () => {
  assert.equal(m.extractFallbackQuery('Pick Me Up, Infinite Gacha'), 'Pick Me Up')
  assert.equal(m.extractFallbackQuery('Solo Leveling: Ragnarok'), 'Solo Leveling')
  assert.equal(m.extractFallbackQuery('Omniscient Reader (Official)'), 'Omniscient Reader')
  assert.equal(m.extractFallbackQuery('Lookism'), null)
  assert.equal(m.extractFallbackQuery('A: Something'), null)
})

test('prioritizeMigrationSources ranks library-used sources first and infers dead-source language', () => {
  assert.equal(m.inferDefaultMigrationLang('en', ['pt-BR', 'pt-BR']), 'en')
  assert.equal(m.inferDefaultMigrationLang(null, ['en', 'en', 'ar']), 'en')
  assert.equal(m.inferDefaultMigrationLang(undefined, []), 'all')

  const sources = [
    { id: '0', displayName: 'Local', lang: 'other' },
    { id: '1', displayName: 'Current', lang: 'en' },
    { id: '2', displayName: 'Alpha EN', lang: 'en' },
    { id: '3', displayName: 'Weeb Central', lang: 'en' },
    { id: '4', displayName: 'French Src', lang: 'fr' },
    { id: '5', displayName: 'Multi Src', lang: 'all' },
  ]
  const usage = new Map([['3', 18], ['2', 1]])

  const ordered = m.prioritizeMigrationSources(sources, {
    currentSourceId: '1',
    targetLang: 'en',
    sourceUsage: usage,
  })
  assert.deepEqual(
    ordered.map((s) => s.id),
    ['3', '2'],
  )
})

test('mergeMigrationCandidates ranks exact matches ahead of partial and deduplicates', () => {
  const usage = new Map([['s2', 10], ['s1', 1]])
  const first = m.mergeMigrationCandidates(
    [],
    [
      { id: 10, title: 'Omniscient Reader', sourceId: 's1', sourceName: 'Src 1' },
      { id: 11, title: 'Hero', sourceId: 's1', sourceName: 'Src 1' },
    ],
    "Omniscient Reader's Viewpoint",
    usage,
  )
  assert.deepEqual(
    first.map((c) => c.id),
    [10],
  )

  const second = m.mergeMigrationCandidates(
    first,
    [
      { id: 20, title: "Omniscient Reader's Viewpoint (Official)", sourceId: 's2', sourceName: 'Src 2' },
      { id: 10, title: 'Omniscient Reader', sourceId: 's1', sourceName: 'Src 1' },
    ],
    "Omniscient Reader's Viewpoint",
    usage,
  )
  assert.deepEqual(
    second.map((c) => c.id),
    [20, 10],
  )
  assert.equal(second[0].tier, 'exact')
})
