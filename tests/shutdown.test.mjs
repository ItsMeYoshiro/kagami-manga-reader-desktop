import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EventEmitter } from 'node:events'
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript'
import { loadUtility } from './helpers.mjs'

const { sendToLiveWindow } = await loadUtility('../src/main/window-ipc.ts')

test('status IPC ignores absent and destroyed windows without accessing webContents', () => {
  assert.equal(sendToLiveWindow(null, 'status'), false)
  assert.equal(sendToLiveWindow({ isDestroyed: () => true, get webContents() { throw new Error('Object has been destroyed') } }, 'status'), false)
})

test('status IPC ignores a destroyed renderer and delivers live messages unchanged', () => {
  const sent = []
  const contents = { isDestroyed: () => true, send: (...args) => sent.push(args) }
  const window = { isDestroyed: () => false, webContents: contents }
  assert.equal(sendToLiveWindow(window, 'status', 1), false)
  contents.isDestroyed = () => false
  assert.equal(sendToLiveWindow(window, 'status', { phase: 'ready' }), true)
  assert.deepEqual(sent, [['status', { phase: 'ready' }]])
})

const dataModule = (source) => 'data:text/javascript,' + encodeURIComponent(source)
async function loadManager(path, stubs) {
  let source = readFileSync(new URL(path, import.meta.url), 'utf8')
  for (const [name, code] of Object.entries(stubs)) source = source.replace("from '" + name + "'", 'from ' + JSON.stringify(dataModule(code)))
  const js = transpileModule(source, { compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 } }).outputText
  return import(dataModule(js))
}
const spawnStub = 'export const spawn = (...args) => globalThis.__kagamiShutdownSpawn(...args)'
const { ServerManager } = await loadManager('../src/main/server/manager.ts', {
  './paths': 'export const findServerPaths = () => ({javaExe: "java", jar: "server.jar"})',
  'node:child_process': spawnStub,
})
const { SolverManager } = await loadManager('../src/main/solver/manager.ts', {
  electron: 'export const app = {isPackaged: true}',
  'node:fs': 'export const existsSync = () => true',
  'node:path': 'export const dirname = () => "."; export const join = () => "solver.exe"; export const resolve = () => "."',
  './policy': 'export const isSolverReadyResponse = () => true; export const solverProcessEnv = () => ({})',
  'node:child_process': spawnStub,
})

function deferred() {
  let resolve
  const promise = new Promise(r => { resolve = r })
  return { promise, resolve }
}
function fakeChild() {
  const child = new EventEmitter()
  child.kills = 0
  child.kill = () => { child.kills++; return true }
  return child
}
const serverReady = () => ({ ok: true, json: async () => ({data: {aboutServer: {version: 'test'}}}) })
const solverReady = () => ({ ok: true, text: async () => 'ready' })

for (const [name, Manager, ready] of [['server', ServerManager, serverReady], ['solver', SolverManager, solverReady]]) {
  test(name + ' stop during initial probe is idempotent and never starts a child', async (t) => {
    const originalFetch = globalThis.fetch
    const pending = deferred()
    let spawns = 0
    globalThis.fetch = () => pending.promise
    globalThis.__kagamiShutdownSpawn = () => { spawns++; return fakeChild() }
    t.after(() => { globalThis.fetch = originalFetch; delete globalThis.__kagamiShutdownSpawn })
    const manager = new Manager()
    const statuses = []
    manager.on('status', status => statuses.push(status.phase))
    const start = manager.start()
    manager.stop()
    manager.stop()
    pending.resolve(ready())
    await start
    assert.equal(spawns, 0)
    assert.deepEqual(statuses, ['starting', 'stopped'])
    assert.equal(manager.getStatus().phase, 'stopped')
  })

  test(name + ' ignores a late successful startup probe and old child events after stop', async (t) => {
    const originalFetch = globalThis.fetch
    const pending = deferred()
    const probing = deferred()
    const child = fakeChild()
    let calls = 0
    globalThis.fetch = () => {
      if (++calls === 1) return Promise.reject(new Error('closed'))
      probing.resolve()
      return pending.promise
    }
    globalThis.__kagamiShutdownSpawn = () => child
    t.after(() => { globalThis.fetch = originalFetch; delete globalThis.__kagamiShutdownSpawn })
    const manager = new Manager()
    const statuses = []
    manager.on('status', status => statuses.push(status.phase))
    const start = manager.start()
    await probing.promise
    manager.stop()
    manager.stop()
    child.emit('exit', 0, null)
    child.emit('error', new Error('late error'))
    pending.resolve(ready())
    await start
    assert.deepEqual(statuses, ['starting', 'stopped'])
    assert.equal(manager.getStatus().phase, 'stopped')
    if (name === 'server') assert.equal(child.kills, 1)
  })
}
