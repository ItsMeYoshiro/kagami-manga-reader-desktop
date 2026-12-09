import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const {
  mergeMissingSources,
  pruneInstalledSources,
  resolveMissingSources,
  groupMissingSources,
  matchExtensionsForSource,
} = await loadUtility('../src/renderer/src/lib/backup/missingSources.ts')

test('mergeMissingSources deduplicates by id and drops blank entries', () => {
  const merged = mergeMissingSources(
    [{ id: '1', name: 'Asura Scans' }],
    [
      { id: '1', name: 'Asura Scans' },
      { id: '2', name: 'Comick' },
      { id: '', name: 'Blank' },
    ],
  )
  assert.deepEqual(merged, [
    { id: '1', name: 'Asura Scans' },
    { id: '2', name: 'Comick' },
  ])
})

test('pruneInstalledSources drops sources once their extensions are installed', () => {
  const recorded = [
    { id: '1', name: 'Asura Scans' },
    { id: '2', name: 'Comick' },
  ]
  assert.deepEqual(pruneInstalledSources(recorded, new Set(['1'])), [{ id: '2', name: 'Comick' }])
})

test('resolveMissingSources combines named backup sources with unnamed library gaps and skips local source 0', () => {
  const recorded = [
    { id: '1', name: 'Asura Scans' },
    { id: '2', name: 'Weeb Central' },
  ]
  const library = [
    { sourceId: '1', source: null },
    { sourceId: '1', source: null },
    { sourceId: '2', source: { id: '2' } },
    { sourceId: '3', source: null },
    { sourceId: '0', source: null },
  ]
  const summary = resolveMissingSources(recorded, library, new Set(['2']))
  assert.deepEqual(summary, {
    named: [{ id: '1', name: 'Asura Scans', titles: 2 }],
    unnamedSources: 1,
    affectedTitles: 3,
  })
})

test('resolveMissingSources reports nothing missing once all sources are installed', () => {
  const recorded = [{ id: '1', name: 'Asura Scans' }]
  const library = [{ sourceId: '1', source: { id: '1' } }]
  assert.deepEqual(resolveMissingSources(recorded, library, new Set(['1'])), {
    named: [],
    unnamedSources: 0,
    affectedTitles: 0,
  })
})

test('groupMissingSources groups affected titles by source and sorts largest gaps first', () => {
  const recorded = [
    { id: '10', name: 'Comick' },
    { id: '20', name: 'Asura Scans' },
  ]
  const library = [
    { id: 1, title: 'Solo Leveling', sourceId: '20', source: null },
    { id: 2, title: 'Omniscient Reader', sourceId: '20', source: null },
    { id: 3, title: 'Dandadan', sourceId: '10', source: null },
    { id: 4, title: 'Mystery Title', sourceId: '30', source: null },
    { id: 5, title: 'One Piece', sourceId: '40', source: { id: '40' } },
  ]

  const groups = groupMissingSources(recorded, library, new Set(['40']))
  assert.deepEqual(groups, [
    {
      id: '20',
      name: 'Asura Scans',
      entries: [
        { id: 1, title: 'Solo Leveling' },
        { id: 2, title: 'Omniscient Reader' },
      ],
    },
    {
      id: '10',
      name: 'Comick',
      entries: [{ id: 3, title: 'Dandadan' }],
    },
    {
      id: '30',
      name: null,
      entries: [{ id: 4, title: 'Mystery Title' }],
    },
  ])
})

test('matchExtensionsForSource ranks exact normalized matches ahead of partial matches and skips installed ones', () => {
  const extensions = [
    { name: 'Asura Scans Extra', isInstalled: false },
    { name: 'AsuraScans', isInstalled: false },
    { name: 'Asura Scans', isInstalled: true },
    { name: 'MangaDex', isInstalled: false },
  ]
  assert.deepEqual(
    matchExtensionsForSource(extensions, 'Asura Scans').map((e) => e.name),
    ['AsuraScans', 'Asura Scans Extra'],
  )
  assert.deepEqual(matchExtensionsForSource(extensions, null), [])
})

test('resolveMissingSources and groupMissingSources auto-drop 0-title sources and honor dismissedIds', () => {
  const recorded = [
    { id: '1', name: 'Empty Source' },
    { id: '2', name: 'Dead Source' },
  ]
  const library = [
    { id: 10, title: 'Blame!', sourceId: '2', source: null },
    { id: 11, title: 'Monster', sourceId: '3', source: null },
  ]

  // Empty Source has 0 titles in the library so it is automatically omitted.
  assert.deepEqual(resolveMissingSources(recorded, library, new Set()), {
    named: [{ id: '2', name: 'Dead Source', titles: 1 }],
    unnamedSources: 1,
    affectedTitles: 2,
  })
  assert.deepEqual(
    groupMissingSources(recorded, library, new Set()).map((g) => g.id),
    ['2', '3'],
  )

  // Dismissing both remaining missing sources clears both summary and groups.
  const dismissed = new Set(['2', '3'])
  assert.deepEqual(resolveMissingSources(recorded, library, new Set(), dismissed), {
    named: [],
    unnamedSources: 0,
    affectedTitles: 0,
  })
  assert.deepEqual(groupMissingSources(recorded, library, new Set(), dismissed), [])
})
