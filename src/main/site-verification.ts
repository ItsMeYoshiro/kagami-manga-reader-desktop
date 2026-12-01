import { BrowserWindow, clipboard, net, shell } from 'electron'
import type { LocalSolverProbe } from '../shared/types'
import { webViewEntryUrl } from './webview-url'

export type UserAgentProfile = 'system' | 'desktop' | 'mobile'

/** User-entered sites are always opened in a sandboxed, non-privileged window. */
export function verifiedSiteUrl(raw: string): URL {
  const url = new URL(raw)
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
    throw new Error('Only public HTTPS website URLs are allowed.')
  }
  if (url.hostname === 'localhost' || url.hostname.endsWith('.localhost') || url.hostname === '[::1]' ||
      /^(?:127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(url.hostname) ||
      url.hostname.startsWith('[fc') || url.hostname.startsWith('[fd') || url.hostname.startsWith('[fe80:')) {
    throw new Error('Local and private-network addresses are not accepted.')
  }
  return url
}

// Per-site profiles are deliberately stable. Repeatedly rotating user agents
// during a challenge invalidates ordinary signed sessions and is not reliable.
const chrome = process.versions.chrome ?? '131.0.0.0'
const DESKTOP_UA = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chrome} Safari/537.36`
const MOBILE_UA = `Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chrome} Mobile Safari/537.36`

// Keep verification windows alive after their IPC handler returns. Electron
// windows without a retained JS reference can be garbage-collected and closed.
const verificationWindows = new Set<BrowserWindow>()

/** Check only a user-configured loopback service; never probe arbitrary URLs. */
export async function probeLocalSolver(raw: string): Promise<LocalSolverProbe> {
  const address = new URL(raw)
  if (address.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(address.hostname) ||
      !address.port || address.username || address.password || address.pathname !== '/' || address.search || address.hash) {
    throw new Error('The solver health check only accepts a loopback HTTP service with a port.')
  }
  try {
    const result = await net.fetch(address.origin, { method: 'GET', signal: AbortSignal.timeout(3500) })
    return { reachable: result.ok, status: result.status }
  } catch {
    return { reachable: false }
  }
}

function guardedWindow(serverOrigin?: string): BrowserWindow {
  const window = new BrowserWindow({
    width: 1080,
    height: 820,
    minWidth: 600,
    minHeight: 500,
    title: 'Kagami — Site verification',
    autoHideMenuBar: true,
    webPreferences: {
      partition: 'persist:kagami-site-verification',
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  })
  verificationWindows.add(window)
  window.on('closed', () => verificationWindows.delete(window))
  const allowed = (address: string): boolean => {
    try {
      if (serverOrigin && new URL(address).origin === serverOrigin) return true
      verifiedSiteUrl(address)
      return true
    } catch { return false }
  }
  window.webContents.on('will-navigate', (event, url) => {
    if (!allowed(url)) event.preventDefault()
  })
  window.webContents.on('will-redirect', (event, url) => {
    if (!allowed(url)) event.preventDefault()
  })
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (allowed(url) && url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })
  return window
}

/** Independent browser: its cookies persist across app launches, but are NOT Suwayomi's cookies. */
export async function openSiteBrowser(raw: string, profile: UserAgentProfile): Promise<void> {
  const url = verifiedSiteUrl(raw)
  if (!['system', 'desktop', 'mobile'].includes(profile)) throw new Error('Invalid profile')
  const window = guardedWindow()
  if (profile === 'desktop') window.webContents.setUserAgent(DESKTOP_UA)
  if (profile === 'mobile') window.webContents.setUserAgent(MOBILE_UA)
  try {
    await window.loadURL(url.toString())
  } catch (cause) {
    if (!window.isDestroyed()) window.close()
    throw cause
  }
}

/**
 * The page at /api/v1/webview controls the KCEF instance owned by Suwayomi.
 * Awaiting its *window closing* (not just the HTML load) lets the renderer
 * retry the extension only after the human verification actually finishes.
 */
export async function openServerVerification(raw: string, serverBaseUrl: string): Promise<void> {
  const url = verifiedSiteUrl(raw)
  const backend = new URL(serverBaseUrl)
  if (backend.protocol !== 'http:' || backend.hostname !== '127.0.0.1') {
    throw new Error('The verification WebView must use the local Suwayomi server.')
  }
  // Supply the source in Suwayomi's documented #URL entry path; the clipboard
  // is merely a fallback if an older bundled WebView does not prefill it.
  clipboard.writeText(url.toString())
  const window = guardedWindow(backend.origin)
  window.setTitle('Kagami — Suwayomi WebView (site URL copied)')
  try {
    const closed = new Promise<void>((resolve) => { window.once('closed', resolve) })
    await window.loadURL(webViewEntryUrl(backend.origin, url))
    await closed
  } catch (cause) {
    if (!window.isDestroyed()) window.close()
    throw cause
  }
}
