import { join } from 'node:path'
import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { ServerManager } from './server/manager'
import { checkForUpdate } from './update'
import { IPC, type ServerStatus, type WindowState, type PerformanceSnapshot } from '../shared/types'
import { openSiteBrowser, openServerVerification, probeLocalSolver } from './site-verification'
import type { UserAgentProfile } from '../shared/types'
import { ocrVisibleReader } from './ocr'
import { SolverManager } from './solver/manager'
import { autoConfigureBundledSolver } from './solver/auto-configure'
import { sendToLiveWindow } from './window-ipc'

const server = new ServerManager()
const solver = new SolverManager()
let mainWindow: BrowserWindow | null = null
let quitting = false

function shutdown(): void {
  if (quitting) return
  // Mark shutdown before stop() emits status synchronously. Never notify a
  // renderer during teardown, even when Electron quits with windows still open.
  quitting = true
  try { server.stop() } catch (cause) { console.error('[server] Shutdown failed:', cause) }
  try { solver.stop() } catch (cause) { console.error('[solver] Shutdown failed:', cause) }
}

function sendStatus(channel: string, ...args: unknown[]): void {
  if (!quitting) sendToLiveWindow(mainWindow, channel, ...args)
}

function windowState(): WindowState {
  const window = mainWindow
  if (!window || window.isDestroyed()) return { maximized: false, fullScreen: false }
  return { maximized: window.isMaximized(), fullScreen: window.isFullScreen() }
}

function sendWindowState(fullScreen?: boolean): void {
  if (quitting) return
  const state = windowState()
  if (fullScreen !== undefined) state.fullScreen = fullScreen
  sendStatus(IPC.windowStateChanged, state)
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 940,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    // The window's colour before the renderer paints. Has to match
    // --color-bg in index.css, or opening the app flashes.
    backgroundColor: '#0c0b0f',
    title: 'Kagami',
    // When packaged, the window inherits the icon from its own .exe. In dev
    // the executable is Electron's, so without this the taskbar shows theirs.
    ...(app.isPackaged ? {} : { icon: join(__dirname, '../../build/icon.ico') }),
    webPreferences: {
      // Chromium throttles background renderers, which delays the download
      // queue's subscription messages by several seconds. A reader with
      // downloads running spends much of its time minimised, so progress has
      // to keep arriving.
      backgroundThrottling: false,
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  const window = mainWindow
  window.once('closed', () => {
    if (mainWindow === window) mainWindow = null
  })
  window.on('ready-to-show', () => {
    if (!quitting && !window.isDestroyed()) window.show()
  })
  window.on('maximize', () => sendWindowState())
  window.on('unmaximize', () => sendWindowState())
  // Windows can still report the old state inside these callbacks.
  // Upstream c51d60f: report the state named by the event instead.
  window.on('enter-full-screen', () => sendWindowState(true))
  window.on('leave-full-screen', () => sendWindowState(false))
  window.on('restore', () => sendWindowState())

  // External links go to the system browser, never inside the app.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })

  // Development deep link: KAGAMI_ROUTE=/manga/1 opens straight onto that
  // screen, instead of navigating the UI again after every restart.
  const route = process.env.KAGAMI_ROUTE
  const hash = route ? { hash: route } : undefined

  if (process.env.ELECTRON_RENDERER_URL) {
    const url = new URL(process.env.ELECTRON_RENDERER_URL)
    if (route) url.hash = route
    void mainWindow.loadURL(url.toString())
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'), hash)
  }
}

// A single instance: two would try to start two servers on the same port.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!quitting && mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  void app.whenReady().then(() => {
    if (quitting) return
    ipcMain.handle(IPC.serverGetStatus, () => server.getStatus())
    ipcMain.handle(IPC.serverRestart, () => { if (!quitting) return server.restart() })
    ipcMain.handle(IPC.updateCheck, () => checkForUpdate())
    // Clear only HTTP cache, not cookies, localStorage, database or downloads.
    ipcMain.handle(IPC.performanceSnapshot, async (event): Promise<PerformanceSnapshot> => {
      if (quitting || !mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) throw new Error('Unavailable')
      const cacheBytes = await event.sender.session.getCacheSize()
      return { cacheBytes, processes: app.getAppMetrics().map(metric => ({
        type: metric.type, workingSetKiB: metric.memory.workingSetSize, cpuPercent: metric.cpu.percentCPUUsage,
      })) }
    })
    ipcMain.handle(IPC.performanceClearCache, async (event) => {
      if (quitting || !mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) throw new Error('Unavailable')
      await event.sender.session.clearCache()
    })
    ipcMain.handle(IPC.siteOpenBrowser, (_event, url: string, profile: UserAgentProfile) =>
      openSiteBrowser(url, profile),
    )
    ipcMain.handle(IPC.siteOpenServerWebView, (_event, url: string) =>
      openServerVerification(url, server.getStatus().baseUrl),
    )
    ipcMain.handle(IPC.siteProbeSolver, (_event, url: string) => probeLocalSolver(url))
    ipcMain.handle(IPC.siteGetManagedSolverStatus, () => solver.getStatus())
    ipcMain.handle(IPC.readerOcr, (_event, region, language) => ocrVisibleReader(mainWindow, region, language))
    ipcMain.handle(IPC.windowGetState, () => windowState())
    ipcMain.handle(IPC.windowSetFullScreen, (_event, enabled: boolean) => {
      if (typeof enabled !== 'boolean') throw new Error('Invalid fullscreen state')
      if (quitting || !mainWindow || mainWindow.isDestroyed()) return windowState()
      mainWindow.setFullScreen(enabled)
      return { ...windowState(), fullScreen: enabled }
    })

    server.on('status', (status: ServerStatus) => {
      sendStatus(IPC.serverStatusChanged, status)
    })
    solver.on('status', (status) => {
      sendStatus(IPC.siteManagedSolverStatusChanged, status)
    })

    createWindow()
    // Does not block the window: the renderer shows progress over IPC.
    // Bring up both bundled services in parallel. Source requests do not
    // trigger an implicit process start, so a running library stays responsive.
    void Promise.all([server.start(), solver.start()]).then(async () => {
      // Only change settings in the JVM that Kagami started, once. Respect an
      // external backend or a user's later explicit disable/custom endpoint.
      if (quitting || server.getStatus().phase !== 'ready' ||
          !['ready', 'external'].includes(solver.getStatus().phase)) return
      try {
        await autoConfigureBundledSolver(
          server.getStatus().baseUrl,
          join(app.getPath('userData'), 'managed-solver-configured-v1'),
        )
      } catch (cause) {
        console.warn('[solver] Could not auto-configure Suwayomi:', cause)
      }
    }).catch((cause) => console.error('[solver] Startup failed:', cause))

    app.on('activate', () => {
      if (!quitting && BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  // Both hooks may run for one quit. The fallback must never stop twice.
  app.on('before-quit', shutdown)
  process.on('exit', shutdown)
}
