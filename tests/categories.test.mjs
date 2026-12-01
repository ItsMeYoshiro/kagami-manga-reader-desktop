import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'
const { visibleCategories } = await loadUtility('../src/renderer/src/lib/categories.ts')
test('hide restored empty default only, keep occupied and custom empty categories', () => {
  const c = (id,name,def,count,order=id) => ({id,name,default:def,order,mangas:{totalCount:count}})
  const nodes = [c(0,'Default',true,2), c(1,'Default',false,0), c(2,'Default',false,1), c(3,'Favorites',false,0,0)]
  assert.deepEqual(visibleCategories(nodes).map(x=>x.id),[3,2])
  assert.equal(nodes.length,4)
})
