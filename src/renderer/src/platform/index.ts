import type { AppNotification, ServerStatus, TrackerOAuthResult, UpdateInfo } from '@shared/types'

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
  isFullScreen(): Promise<boolean>
  setFullScreen(enabled: boolean): Promise<void>
  onFullScreenChanged(cb: (fullScreen: boolean) => void): () => void
  /** Fires when the shell asks the renderer to open an internal route (e.g. clicking a toast). */
  onNavigate(cb: (route: string) => void): () => void
  /** Shows a best-effort desktop notification when supported by the host shell. */
  notify(payload: AppNotification): Promise<void>
  /** Runs a localhost OAuth callback flow for a tracker ID when on desktop. */
  startTrackerOAuth(trackerId: number): Promise<TrackerOAuthResult>
  cancelTrackerOAuth(): Promise<void>
  /** true inside Electron; false in a plain browser. */
  readonly isDesktop: boolean
}

const electron: Platform = {
  getServerStatus: () => window.kagami.server.getStatus(),
  restartServer: () => window.kagami.server.restart(),
  onServerStatusChanged: (cb) => window.kagami.server.onStatusChanged(cb),
  checkForUpdate: () => window.kagami.update.check(),
  isFullScreen: () => window.kagami.window.isFullScreen(),
  setFullScreen: (enabled) => window.kagami.window.setFullScreen(enabled),
  onFullScreenChanged: (cb) => window.kagami.window.onFullScreenChanged(cb),
  onNavigate: (cb) => window.kagami.window.onNavigate(cb),
  notify: (payload) => window.kagami.notifications.show(payload),
  startTrackerOAuth: (trackerId) => window.kagami.trackers.startOAuth(trackerId),
  cancelTrackerOAuth: () => window.kagami.trackers.cancelOAuth(),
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
  // The page's own fullscreen is the nearest a browser tab has.
  isFullScreen: async () => document.fullscreenElement !== null,
  setFullScreen: async (enabled) => {
    if (enabled) await document.documentElement.requestFullscreen()
    else if (document.fullscreenElement) await document.exitFullscreen()
  },
  onFullScreenChanged: (cb) => {
    const listener = (): void => cb(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', listener)
    return () => document.removeEventListener('fullscreenchange', listener)
  },
  onNavigate: () => () => {},
  notify: async () => {},
  startTrackerOAuth: async () => ({ ok: false, reason: 'unsupported' }),
  cancelTrackerOAuth: async () => {},
  isDesktop: false,
}

export const platform: Platform =
  typeof window !== 'undefined' && window.kagami ? electron : browser
