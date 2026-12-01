import type { ServerStatus, UpdateInfo, UserAgentProfile, WindowState, LocalSolverProbe, ManagedSolverStatus, OcrRegion, OcrLanguage, PerformanceSnapshot } from '@shared/types'

/**
 * The platform boundary.
 *
 * Everything else in the renderer imports from here and never from 'electron'.
 * Porting the UI to another shell (Tauri, PWA) means rewriting this one file —
 * no component has to change.
 */
export interface Platform {
  performanceSnapshot(): Promise<PerformanceSnapshot>
  clearHttpCache(): Promise<void>
  getServerStatus(): Promise<ServerStatus>
  restartServer(): Promise<void>
  onServerStatusChanged(cb: (status: ServerStatus) => void): () => void
  /** Asks whether a newer release exists. Never throws; says so instead. */
  checkForUpdate(): Promise<UpdateInfo>
  openSiteBrowser(url: string, profile: UserAgentProfile): Promise<void>
  openServerWebView(url: string): Promise<void>
  probeSolver(url: string): Promise<LocalSolverProbe>
  getManagedSolverStatus(): Promise<ManagedSolverStatus>
  ocrReader(region: OcrRegion, language: OcrLanguage): Promise<string>
  getWindowState(): Promise<WindowState>
  setFullScreen(enabled: boolean): Promise<WindowState>
  onWindowStateChanged(cb: (state: WindowState) => void): () => void
  /** true inside Electron; false in a plain browser. */
  readonly isDesktop: boolean
}

const electron: Platform = {
  performanceSnapshot: () => window.kagami.performance.snapshot(),
  clearHttpCache: () => window.kagami.performance.clearCache(),
  getServerStatus: () => window.kagami.server.getStatus(),
  restartServer: () => window.kagami.server.restart(),
  onServerStatusChanged: (cb) => window.kagami.server.onStatusChanged(cb),
  checkForUpdate: () => window.kagami.update.check(),
  openSiteBrowser: (url, profile) => window.kagami.site.openBrowser(url, profile),
  openServerWebView: (url) => window.kagami.site.openServerWebView(url),
  probeSolver: (url) => window.kagami.site.probeSolver(url),
  getManagedSolverStatus: () => window.kagami.site.getManagedSolverStatus(),
  ocrReader: (region, language) => window.kagami.reader.ocr(region, language),
  getWindowState: () => window.kagami.window.getState(),
  setFullScreen: (enabled) => window.kagami.window.setFullScreen(enabled),
  onWindowStateChanged: (cb) => window.kagami.window.onStateChanged(cb),
  isDesktop: true,
}

/**
 * Fallback for running the renderer in a browser (handy for working on the UI
 * without starting Electron). Assumes a server already listening on the
 * default port.
 */
const browser: Platform = {
  performanceSnapshot: async () => { throw new Error('Desktop only') },
  clearHttpCache: async () => { throw new Error('Desktop only') },
  getServerStatus: async () => ({ phase: 'external', baseUrl: 'http://127.0.0.1:4567' }),
  restartServer: async () => {},
  onServerStatusChanged: () => () => {},
  // In a browser there is no installed build to be out of date.
  checkForUpdate: async () => ({ current: '0.0.0', available: false }),
  openSiteBrowser: async (url) => { window.open(url, '_blank', 'noopener') },
  openServerWebView: async () => { throw new Error('Suwayomi WebView is available only in the desktop app.') },
  probeSolver: async () => ({ reachable: false }),
  getManagedSolverStatus: async () => ({ phase: 'missing' }),
  ocrReader: async () => { throw new Error('On-device OCR is only available in the desktop app.') },
  getWindowState: async () => ({ maximized: false, fullScreen: !!document.fullscreenElement }),
  setFullScreen: async (enabled) => {
    if (enabled && !document.fullscreenElement) await document.documentElement.requestFullscreen()
    else if (!enabled && document.fullscreenElement) await document.exitFullscreen()
    return { maximized: false, fullScreen: !!document.fullscreenElement }
  },
  onWindowStateChanged: (cb) => {
    const listener = (): void => cb({ maximized: false, fullScreen: !!document.fullscreenElement })
    document.addEventListener('fullscreenchange', listener)
    return () => document.removeEventListener('fullscreenchange', listener)
  },
  isDesktop: false,
}

export const platform: Platform =
  typeof window !== 'undefined' && window.kagami ? electron : browser
