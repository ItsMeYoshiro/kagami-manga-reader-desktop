import { join } from 'node:path'
import { app, shell, BrowserWindow, Notification, ipcMain } from 'electron'
import { ServerManager } from './server/manager'
import { checkForUpdate } from './update'
import { TrackerOAuthFlow } from './trackerOAuth'
import { IPC, type ServerStatus } from '../shared/types'

const server = new ServerManager()
const trackerOAuth = new TrackerOAuthFlow()
// Keep live Notification instances rooted until click/close/failed so GC
// cannot drop their click listener while the toast is still visible.
const activeNotifications = new Set<Notification>()
let mainWindow: BrowserWindow | null = null

// Match electron-builder.yml's appId so Windows attributes desktop toasts to
// the installed shortcut rather than dropping them or showing Electron's name.
const APP_USER_MODEL_ID = 'dev.kaioedu.kagami'
if (process.platform === 'win32') {
  app.setAppUserModelId(APP_USER_MODEL_ID)
}

function isHttpsUrl(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:'
  } catch {
    return false
  }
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

  mainWindow.on('ready-to-show', () => mainWindow?.show())

  // Full screen can also come from the window menu's F11, which the renderer
  // never sees; these events are what keep the reader in step either way.
  //
  // The event names the new state; asking isFullScreen() here does not. On
  // Windows it still answers with the old one while these handlers run, so the
  // reader was told "windowed" on entering full screen and the reverse on
  // leaving.
  const win = mainWindow
  win.on('enter-full-screen', () => win.webContents.send(IPC.windowFullScreenChanged, true))
  win.on('leave-full-screen', () => win.webContents.send(IPC.windowFullScreenChanged, false))

  // External links go to the system browser, never inside the app. Only
  // https: is handed over: a link from a source or tracker could otherwise
  // reach file:, custom protocol handlers and the like through the OS.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isHttpsUrl(url)) void shell.openExternal(url)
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
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  void app.whenReady().then(() => {
    ipcMain.handle(IPC.serverGetStatus, () => server.getStatus())
    ipcMain.handle(IPC.serverRestart, () => server.restart())
    ipcMain.handle(IPC.updateCheck, () => checkForUpdate())
    ipcMain.handle(IPC.windowIsFullScreen, () => mainWindow?.isFullScreen() ?? false)
    ipcMain.handle(IPC.windowSetFullScreen, (_e, enabled: unknown) => {
      // The renderer is ours, but an IPC argument is still input.
      if (typeof enabled !== 'boolean') throw new Error('setFullScreen expects a boolean')
      mainWindow?.setFullScreen(enabled)
    })
    ipcMain.handle(IPC.trackerOAuthStart, (_e, trackerId: unknown) => {
      if (typeof trackerId !== 'number' || !Number.isInteger(trackerId) || trackerId <= 0) {
        throw new Error('trackerOAuthStart expects a positive integer tracker ID')
      }
      return trackerOAuth.start(trackerId, server.getStatus().baseUrl, () => {
        if (mainWindow) {
          if (mainWindow.isMinimized()) mainWindow.restore()
          mainWindow.focus()
        }
      })
    })
    ipcMain.handle(IPC.trackerOAuthCancel, () => {
      trackerOAuth.cancel()
    })
    ipcMain.handle(IPC.notifyShow, (_e, payload: unknown) => {
      if (typeof payload !== 'object' || payload === null) {
        throw new Error('notifyShow expects an object payload')
      }
      const { title, body, route } = payload as Record<string, unknown>
      if (typeof title !== 'string' || typeof body !== 'string') {
        throw new Error('notifyShow expects string title and body')
      }
      const cleanTitle = title.trim().slice(0, 120)
      const cleanBody = body.trim().slice(0, 300)
      if (!cleanTitle || !cleanBody) return
      const cleanRoute =
        typeof route === 'string' && route.startsWith('/') && !route.startsWith('//')
          ? route.slice(0, 120)
          : undefined
      if (!Notification.isSupported()) return
      try {
        const toast = new Notification({ title: cleanTitle, body: cleanBody })
        activeNotifications.add(toast)
        const release = (): void => {
          activeNotifications.delete(toast)
        }
        toast.on('click', () => {
          release()
          if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore()
            mainWindow.focus()
            if (cleanRoute) mainWindow.webContents.send(IPC.windowNavigate, cleanRoute)
          }
        })
        toast.on('close', release)
        toast.on('failed', release)
        toast.show()
      } catch {
        // Desktop notifications are best-effort; the in-app notice still shows.
      }
    })

    server.on('status', (status: ServerStatus) => {
      mainWindow?.webContents.send(IPC.serverStatusChanged, status)
    })

    createWindow()
    // Does not block the window: the renderer shows progress over IPC.
    void server.start()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  // The JVM is our child: it has to die with us, or it is orphaned holding the port.
  app.on('before-quit', () => {
    trackerOAuth.cancel()
    server.stop()
  })
  process.on('exit', () => server.stop())
}
