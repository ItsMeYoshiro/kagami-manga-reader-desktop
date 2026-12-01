import type { ServerStatus, UpdateInfo, UserAgentProfile } from '@shared/types'

/**
 * The platform boundary.
 *
 * Everything else in the renderer imports from here and never from 'electron'.
 * Porting the UI to another shell (Tauri, PWA) means rewriting this one file —
 * no component has to change.
 */
export interface Platform {
  getServerStatus(): Promise<ServerStatus>
  restartServer(): Promise<void>
  onServerStatusChanged(cb: (status: ServerStatus) => void): () => void
  /** Asks whether a newer release exists. Never throws; says so instead. */
  checkForUpdate(): Promise<UpdateInfo>
  openSiteBrowser(url: string, profile: UserAgentProfile): Promise<void>
  openServerWebView(url: string): Promise<void>
  /** true inside Electron; false in a plain browser. */
  readonly isDesktop: boolean
}

const electron: Platform = {
  getServerStatus: () => window.kagami.server.getStatus(),
  restartServer: () => window.kagami.server.restart(),
  onServerStatusChanged: (cb) => window.kagami.server.onStatusChanged(cb),
  checkForUpdate: () => window.kagami.update.check(),
  openSiteBrowser: (url, profile) => window.kagami.site.openBrowser(url, profile),
  openServerWebView: (url) => window.kagami.site.openServerWebView(url),
  isDesktop: true,
}

/**
 * Fallback for running the renderer in a browser (handy for working on the UI
 * without starting Electron). Assumes a server already listening on the
 * default port.
 */
const browser: Platform = {
  getServerStatus: async () => ({ phase: 'external', baseUrl: 'http://127.0.0.1:4567' }),
  restartServer: async () => {},
  onServerStatusChanged: () => () => {},
  // In a browser there is no installed build to be out of date.
  checkForUpdate: async () => ({ current: '0.0.0', available: false }),
  openSiteBrowser: async (url) => { window.open(url, '_blank', 'noopener') },
  openServerWebView: async () => { throw new Error('Suwayomi WebView is available only in the desktop app.') },
  isDesktop: false,
}

export const platform: Platform =
  typeof window !== 'undefined' && window.kagami ? electron : browser
