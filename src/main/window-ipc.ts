/** Electron objects can outlive their native window or renderer. */
type WindowTarget = {
  isDestroyed(): boolean
  webContents: {
    isDestroyed(): boolean
    send(channel: string, ...args: unknown[]): void
  }
}

export function sendToLiveWindow(window: WindowTarget | null, channel: string, ...args: unknown[]): boolean {
  if (!window || window.isDestroyed()) return false
  const contents = window.webContents
  if (contents.isDestroyed()) return false
  contents.send(channel, ...args)
  return true
}
