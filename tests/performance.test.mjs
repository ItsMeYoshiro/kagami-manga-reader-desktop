import test from 'node:test'
import assert from 'node:assert/strict'
import { loadUtility } from './helpers.mjs'
const { PROFILES, normalizePerformanceMode, preloadUrls, reconcilePreloads } = await loadUtility('../src/renderer/src/lib/reader/performance.ts')
const { makeLayout, budgetedRange, visibleRange } = await loadUtility('../src/renderer/src/lib/reader/virtualLayout.ts')
test('performance modes are validated and prefetch stays bounded', () => {
  assert.equal(normalizePerformanceMode('bad'),'balanced')
  const pages = Array.from({length:100},(_,i)=>String(i))
  assert.deepEqual(preloadUrls(pages,10,PROFILES.low),['11'])
  assert.equal(preloadUrls(pages,10,PROFILES.fast).length,7)
  assert.deepEqual(preloadUrls(pages,99,PROFILES.low),[])
})
test('overlapping preload windows reuse work and drop only obsolete images', () => {
  const active = new Map(), created = [], disposed = []
  const create = url => { created.push(url); return url }
  const dispose = item => disposed.push(item)
  reconcilePreloads(active,['a','b','c'],create,dispose)
  reconcilePreloads(active,['b','c','d'],create,dispose)
  assert.deepEqual(created,['a','b','c','d'])
  assert.deepEqual(disposed,['a'])
  reconcilePreloads(active,[],create,dispose)
  assert.equal(active.size,0)
})
test('decoded pixel budget never hides visible pages, even in low mode', () => {
  const layout = makeLayout(Array.from({length:10000},(_,i)=>({key:String(i),height:100,width:600})))
  const [lo,hi] = visibleRange(layout,500000,700,0)
  const [start,end] = budgetedRange(layout,500000,700,PROFILES.low,()=>6000000)
  assert.ok(start<=lo && end>=hi)
  assert.ok(end-start <= hi-lo+1)
  assert.deepEqual(budgetedRange(layout,500000,700,PROFILES.low,()=>100000000),[lo,hi])
})
test('virtual window remains bounded after 50,000 rows and 1,000 scroll positions', () => {
  const layout=makeLayout(Array.from({length:50000},(_,i)=>({key:String(i),height:800,width:900})))
  for(let i=0;i<1000;i++){
    const [start,end]=budgetedRange(layout,i*39000,800,PROFILES.balanced,()=>3000000)
    assert.ok(end-start<=8)
  }
})
