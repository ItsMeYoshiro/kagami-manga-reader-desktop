import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { summarizeShelf, countTitlesByCategory } = await loadUtility(
  '../src/renderer/src/lib/library/shelves.ts',
)

const library = [
  { id: 1, unreadCount: 3, chapters: { totalCount: 10 }, categories: { nodes: [{ id: 2 }, { id: 3 }] } },
  { id: 2, unreadCount: 0, chapters: { totalCount: 25 }, categories: { nodes: [{ id: 2 }] } },
  { id: 3, unreadCount: 5, chapters: { totalCount: 5 }, categories: { nodes: [] } },
]

test('summarizeShelf counts titles, total chapters, and unread chapters for the given slice', () => {
  assert.deepEqual(summarizeShelf(library), { titles: 3, chapters: 40, unread: 8 })
  assert.deepEqual(summarizeShelf(library.slice(0, 2)), { titles: 2, chapters: 35, unread: 3 })
  assert.deepEqual(summarizeShelf([]), { titles: 0, chapters: 0, unread: 0 })
})

test('countTitlesByCategory counts titles across multiple assigned categories', () => {
  const counts = countTitlesByCategory(library)
  assert.equal(counts.get(2), 2)
  assert.equal(counts.get(3), 1)
  assert.equal(counts.get(99), undefined)
})
