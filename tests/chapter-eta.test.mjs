import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { estimateNextChapter } = await loadUtility('../src/renderer/src/lib/chapters/eta.ts')

const DAY = 86_400_000
const NOW = Date.UTC(2026, 11, 8) // 2026-12-08T00:00:00Z

test('estimateNextChapter predicts weekly ongoing drops and collapses same-day batch uploads', () => {
  const chapters = [
    { uploadDate: String(NOW - 2 * DAY) },
    { uploadDate: String(NOW - 2 * DAY - 3600_000) }, // same-day batch drop
    { uploadDate: String(NOW - 9 * DAY) },
    { uploadDate: String(NOW - 16 * DAY) },
    { uploadDate: String(NOW - 23 * DAY) },
  ]
  const eta = estimateNextChapter(chapters, 'ONGOING', NOW)
  assert.deepEqual(eta, {
    expectedAt: NOW + 5 * DAY,
    daysUntil: 5,
    cadenceDays: 7,
  })
})

test('estimateNextChapter returns null for non-ongoing, sparse, or stalled series', () => {
  const weekly = [
    { uploadDate: String(NOW - 2 * DAY) },
    { uploadDate: String(NOW - 9 * DAY) },
    { uploadDate: String(NOW - 16 * DAY) },
  ]
  assert.equal(estimateNextChapter(weekly, 'COMPLETED', NOW), null)
  assert.equal(estimateNextChapter(weekly.slice(0, 2), 'ONGOING', NOW), null)

  // Stalled well past 2.5x weekly cadence (30 days since last drop).
  const stalled = [
    { uploadDate: String(NOW - 30 * DAY) },
    { uploadDate: String(NOW - 37 * DAY) },
    { uploadDate: String(NOW - 44 * DAY) },
  ]
  assert.equal(estimateNextChapter(stalled, 'ONGOING', NOW), null)
})
