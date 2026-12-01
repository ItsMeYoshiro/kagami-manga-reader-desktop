import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'

const { groupSourceHits, normalizeMangaTitle, matchChapterProgress } = await loadUtility('../src/renderer/src/lib/sources/unified.ts')

test('Arabic spelling variations and diacritics group without merging unrelated titles', () => {
  assert.equal(normalizeMangaTitle('الإِمبراطوريّة!'), normalizeMangaTitle('الامبراطوريه'))
  const groups = groupSourceHits([
    { sourceId: 'a', sourceName: 'A', manga: { id: 1, title: 'Sword Master!' } },
    { sourceId: 'b', sourceName: 'B', manga: { id: 2, title: 'Sword-Master' } },
    { sourceId: 'a', sourceName: 'A', manga: { id: 3, title: 'Sword Master 2' } },
  ])
  assert.equal(groups[0].hits.length, 2)
  assert.equal(groups[1].hits.length, 1)
})

test('migration copies only reliable chapter-number matches, never a shifted index', () => {
  const old = [
    { id: 1, name: 'Chapter 1', chapterNumber: 1, isRead: true, lastPageRead: 20 },
    { id: 2, name: 'Chapter 2', chapterNumber: 2, isRead: true, lastPageRead: 18 },
    { id: 3, name: 'Chapter 3', chapterNumber: 3, isRead: false, lastPageRead: 8 },
  ]
  const newest = [
    { id: 9, name: 'Chapter 3', chapterNumber: 3, isRead: false, lastPageRead: 0 },
    { id: 7, name: 'Chapter 1', chapterNumber: 1, isRead: false, lastPageRead: 0 },
  ]
  assert.deepEqual(matchChapterProgress(old, newest).map((pair) => [pair.from.id, pair.to.id]), [[1, 7], [3, 9]])
})

test('ambiguous editions are skipped rather than guessing', () => {
  const chapter = (id, name, chapterNumber) => ({id,name,chapterNumber,isRead:true,lastPageRead:4})
  assert.deepEqual(matchChapterProgress([chapter(1,'Ch 4',4)], [chapter(2,'A',4),chapter(3,'B',4)]), [])
  assert.equal(matchChapterProgress([chapter(1,'Ch 4',4)], [chapter(2,'Ch 4',4),chapter(3,'B',4)])[0].to.id,2)
  assert.deepEqual(matchChapterProgress([chapter(1,'Extra',0)], [chapter(2,'Extra',4)]), [])
})
