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

  // Stalled well past cadence (30 days since last drop).
  const stalled = [
    { uploadDate: String(NOW - 30 * DAY) },
    { uploadDate: String(NOW - 37 * DAY) },
    { uploadDate: String(NOW - 44 * DAY) },
  ]
  assert.equal(estimateNextChapter(stalled, 'ONGOING', NOW), null)
})

test('estimateNextChapter keeps due-soon within a short overdue grace window and hides once meaningfully late', () => {
  // Weekly cadence (7d): maxOverdueDays = 1 -> due soon on expected day (0) and 1 day late (-1),
  // hidden at 2+ days late (9+ days since latest chapter).
  const weeklyAt = (daysSinceLatest) => [
    { uploadDate: String(NOW - daysSinceLatest * DAY) },
    { uploadDate: String(NOW - (daysSinceLatest + 7) * DAY) },
    { uploadDate: String(NOW - (daysSinceLatest + 14) * DAY) },
  ]
  assert.equal(estimateNextChapter(weeklyAt(7), 'ONGOING', NOW)?.daysUntil, 0)
  assert.equal(estimateNextChapter(weeklyAt(8), 'ONGOING', NOW)?.daysUntil, -1)
  assert.equal(estimateNextChapter(weeklyAt(9), 'ONGOING', NOW), null)
  assert.equal(estimateNextChapter(weeklyAt(16), 'ONGOING', NOW), null)

  // Monthly cadence (30d): maxOverdueDays = 4 -> due soon through 4 days late, hidden at 5+ days late.
  const monthlyAt = (daysSinceLatest) => [
    { uploadDate: String(NOW - daysSinceLatest * DAY) },
    { uploadDate: String(NOW - (daysSinceLatest + 30) * DAY) },
    { uploadDate: String(NOW - (daysSinceLatest + 60) * DAY) },
  ]
  assert.equal(estimateNextChapter(monthlyAt(34), 'ONGOING', NOW)?.daysUntil, -4)
  assert.equal(estimateNextChapter(monthlyAt(35), 'ONGOING', NOW), null)
})
