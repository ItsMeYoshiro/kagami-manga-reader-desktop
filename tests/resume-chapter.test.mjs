import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { chapterToResume } = await loadUtility('../src/renderer/src/lib/reader/resumeChapter.ts')

const chapters = [
  { id: 3, sourceOrder: 3, isRead: false, lastPageRead: 0 },
  { id: 1, sourceOrder: 1, isRead: false, lastPageRead: 0 },
  { id: 2, sourceOrder: 2, isRead: false, lastPageRead: 4 },
]

test('resumes a partially read chapter over an earlier unread chapter', () => {
  assert.equal(chapterToResume(chapters)?.id, 2)
})

test('chooses first unread chapter in actual source order', () => {
  assert.equal(chapterToResume(chapters.map((c) => ({ ...c, lastPageRead: 0 })))?.id, 1)
})

test('opens last chapter if everything is completed and handles an empty list', () => {
  assert.equal(chapterToResume(chapters.map((c) => ({ ...c, isRead: true })))?.id, 3)
  assert.equal(chapterToResume([]), undefined)
})

test('resumes exact local unread chapter even if backend progress is delayed', () => {
  assert.equal(chapterToResume(chapters, 3)?.id, 3)
  assert.equal(chapterToResume(chapters, 999)?.id, 2)
  assert.equal(chapterToResume(chapters.map(c => c.id === 3 ? {...c, isRead: true} : c), 3)?.id, 2)
})
