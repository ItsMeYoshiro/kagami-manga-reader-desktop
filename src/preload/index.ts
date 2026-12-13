import { contextBridge, ipcRenderer } from 'electron'
import {
  IPC,
  type AppNotification,
  type ServerStatus,
  type TrackerOAuthResult,
  type UpdateInfo,
} from '../shared/types'

/**
 * The only bridge between the renderer and Electron.
 *
 * The renderer never imports 'electron' directly — everything comes through
 * here and is consumed via src/renderer/src/platform. That keeps the UI
 * portable: swapping the shell (Tauri, web) means reimplementing only that
 * one layer.
 */
const api = {
  server: {
    getStatus: (): Promise<ServerStatus> => ipcRenderer.invoke(IPC.serverGetStatus),
    restart: (): Promise<void> => ipcRenderer.invoke(IPC.serverRestart),
    onStatusChanged: (cb: (status: ServerStatus) => void): (() => void) => {
      const listener = (_e: unknown, status: ServerStatus): void => cb(status)
      ipcRenderer.on(IPC.serverStatusChanged, listener)
      return () => ipcRenderer.off(IPC.serverStatusChanged, listener)
    },
  },
  update: {
    check: (): Promise<UpdateInfo> => ipcRenderer.invoke(IPC.updateCheck),
  },
  window: {
    isFullScreen: (): Promise<boolean> => ipcRenderer.invoke(IPC.windowIsFullScreen),
    setFullScreen: (enabled: boolean): Promise<void> =>
      ipcRenderer.invoke(IPC.windowSetFullScreen, enabled),
    onFullScreenChanged: (cb: (fullScreen: boolean) => void): (() => void) => {
      const listener = (_e: unknown, fullScreen: boolean): void => cb(fullScreen)
      ipcRenderer.on(IPC.windowFullScreenChanged, listener)
      return () => ipcRenderer.off(IPC.windowFullScreenChanged, listener)
    },
    onNavigate: (cb: (route: string) => void): (() => void) => {
      const listener = (_e: unknown, route: string): void => cb(route)
      ipcRenderer.on(IPC.windowNavigate, listener)
      return () => ipcRenderer.off(IPC.windowNavigate, listener)
    },
  },
  notifications: {
    show: (payload: AppNotification): Promise<void> => ipcRenderer.invoke(IPC.notifyShow, payload),
  },
  trackers: {
    startOAuth: (trackerId: number): Promise<TrackerOAuthResult> =>
      ipcRenderer.invoke(IPC.trackerOAuthStart, trackerId),
    cancelOAuth: (): Promise<void> => ipcRenderer.invoke(IPC.trackerOAuthCancel),
  },
}

export type KagamiApi = typeof api

contextBridge.exposeInMainWorld('kagami', api)
