import { spawn, type ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { app } from 'electron'
import type { ManagedSolverStatus } from '../../shared/types'
import { isSolverReadyResponse, solverProcessEnv } from './policy'

export const MANAGED_SOLVER_URL = 'http://127.0.0.1:8191'
const STARTUP_TIMEOUT_MS = 90_000
const HEALTH_INTERVAL_MS = 25_000

function bundledExecutable(): string | null {
  const candidates = app.isPackaged
    ? [join(process.resourcesPath, 'solver', 'flaresolverr.exe')]
    : [
        join(app.getAppPath(), 'resources', 'solver', 'flaresolverr.exe'),
        join(resolve(app.getAppPath(), '..'), 'solver', 'flaresolverr', 'flaresolverr.exe'),
      ]
  return candidates.find((path) => existsSync(path)) ?? null
}

type EndpointState = 'ready' | 'occupied' | 'closed'

/** Probe the service identity, not just TCP: another service may own port 8191. */
async function endpointState(): Promise<EndpointState> {
  try {
    const response = await fetch(MANAGED_SOLVER_URL, { signal: AbortSignal.timeout(2000) })
    const body = await response.text()
    return response.ok && isSolverReadyResponse(body.slice(0, 4096)) ? 'ready' : 'occupied'
  } catch { return 'closed' }
}

function killOwnedProcess(child: ChildProcess): void {
  if (!child.pid) return
  if (process.platform === 'win32') {
    // Chrome is a child of the solver. Terminating only the parent leaves
    // Chromium processes running after the Kagami window has closed.
    const task = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {
      windowsHide: true,
      stdio: 'ignore',
    })
    task.on('error', () => child.kill())
  } else child.kill()
}

export class SolverManager extends EventEmitter {
  private status: ManagedSolverStatus = { phase: 'idle' }
  private child: ChildProcess | null = null
  private starting: Promise<void> | null = null
  private healthTimer: NodeJS.Timeout | null = null
  private retryTimer: NodeJS.Timeout | null = null
  private failures = 0
  private stopping = false

  getStatus(): ManagedSolverStatus { return this.status }

  private update(status: ManagedSolverStatus): void {
    this.status = status
    this.emit('status', status)
  }

  /** Attach to a user's already running instance, otherwise start our bundled copy. */
  start(): Promise<void> {
    if (this.starting) return this.starting
    this.stopping = false
    this.starting = this.startImpl().finally(() => { this.starting = null })
    return this.starting
  }

  private async startImpl(): Promise<void> {
    this.update({ phase: 'starting' })
    const endpoint = await endpointState()
    if (this.stopping) return
    if (endpoint === 'ready') {
      this.failures = 0
      this.update({ phase: this.child ? 'ready' : 'external' })
      this.watchHealth()
      return
    }
    if (endpoint === 'occupied') {
      this.update({ phase: 'failed', detail: 'Port 8191 is used by another service.' })
      return
    }

    const executable = bundledExecutable()
    if (!executable) {
      this.update({ phase: 'missing', detail: 'FlareSolverr is not bundled in this build.' })
      return
    }
    if (this.child) {
      const old = this.child
      this.child = null
      killOwnedProcess(old)
    }

    const child = spawn(executable, [], {
      cwd: dirname(executable),
      env: solverProcessEnv(process.env),
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    this.child = child
    child.stdout?.on('data', (data: Buffer) => console.log('[solver]', data.toString().trimEnd()))
    child.stderr?.on('data', (data: Buffer) => console.error('[solver]', data.toString().trimEnd()))
    child.on('error', (cause: Error) => {
      if (this.child !== child || this.stopping) return
      this.child = null
      this.update({ phase: 'failed', detail: cause.message })
      this.scheduleRetry()
    })
    child.on('exit', (code, signal) => {
      if (this.child !== child || this.stopping) return
      this.child = null
      this.update({ phase: 'failed', detail: `Solver exited: code=${code} signal=${signal}` })
      this.scheduleRetry()
    })

    const deadline = Date.now() + STARTUP_TIMEOUT_MS
    while (!this.stopping && this.child === child && Date.now() < deadline) {
      const state = await endpointState()
      // stop() or a child exit may happen while the HTTP probe is pending.
      if (this.stopping || this.child !== child) return
      if (state === 'ready') {
        this.failures = 0
        this.update({ phase: 'ready' })
        this.watchHealth()
        return
      }
      await new Promise((resolve) => setTimeout(resolve, 900))
    }
    if (this.stopping || this.child !== child) return
    this.child = null
    killOwnedProcess(child)
    this.update({ phase: 'failed', detail: 'FlareSolverr did not start within 90 seconds.' })
    this.scheduleRetry()
  }

  private scheduleRetry(): void {
    if (this.stopping || this.retryTimer || this.failures >= 3) return
    const seconds = [3, 8, 20][this.failures++]
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      if (!this.stopping) void this.start()
    }, seconds * 1000)
    this.retryTimer.unref()
  }

  private watchHealth(): void {
    if (this.healthTimer) return
    this.healthTimer = setInterval(() => {
      if (this.stopping || this.starting) return
      void endpointState().then((state) => {
        if (this.stopping || this.starting || state === 'ready') return
        // A manually launched solver may have been closed. Adopt our bundled
        // copy on the next check without forcing the user to restart Kagami.
        this.update({ phase: 'failed', detail: 'FlareSolverr stopped responding.' })
        void this.start()
      })
    }, HEALTH_INTERVAL_MS)
    this.healthTimer.unref()
  }

  stop(): void {
    if (this.stopping) return
    this.stopping = true
    if (this.healthTimer) clearInterval(this.healthTimer)
    if (this.retryTimer) clearTimeout(this.retryTimer)
    this.healthTimer = null
    this.retryTimer = null
    const owned = this.child
    this.child = null
    if (owned) killOwnedProcess(owned)
    this.update({ phase: 'stopped' })
  }
}
