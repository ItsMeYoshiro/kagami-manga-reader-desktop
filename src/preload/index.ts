import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type ServerStatus, type UpdateInfo, type UserAgentProfile, type WindowState, type LocalSolverProbe, type ManagedSolverStatus, type OcrRegion, type OcrLanguage, type PerformanceSnapshot } from '../shared/types'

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
  site: {
    openBrowser: (url: string, profile: UserAgentProfile): Promise<void> =>
      ipcRenderer.invoke(IPC.siteOpenBrowser, url, profile),
    openServerWebView: (url: string): Promise<void> =>
      ipcRenderer.invoke(IPC.siteOpenServerWebView, url),
    probeSolver: (url: string): Promise<LocalSolverProbe> =>
      ipcRenderer.invoke(IPC.siteProbeSolver, url),
    getManagedSolverStatus: (): Promise<ManagedSolverStatus> =>
      ipcRenderer.invoke(IPC.siteGetManagedSolverStatus),
  },
  performance: {
    snapshot: (): Promise<PerformanceSnapshot> => ipcRenderer.invoke(IPC.performanceSnapshot),
    clearCache: (): Promise<void> => ipcRenderer.invoke(IPC.performanceClearCache),
  },
  reader: {
    ocr: (region: OcrRegion, language: OcrLanguage): Promise<string> => ipcRenderer.invoke(IPC.readerOcr, region, language),
  },
  window: {
    getState: (): Promise<WindowState> => ipcRenderer.invoke(IPC.windowGetState),
    setFullScreen: (enabled: boolean): Promise<WindowState> =>
      ipcRenderer.invoke(IPC.windowSetFullScreen, enabled),
    onStateChanged: (cb: (state: WindowState) => void): (() => void) => {
      const listener = (_event: unknown, state: WindowState): void => cb(state)
      ipcRenderer.on(IPC.windowStateChanged, listener)
      return () => ipcRenderer.off(IPC.windowStateChanged, listener)
    },
  },
}

export type KagamiApi = typeof api

contextBridge.exposeInMainWorld('kagami', api)
