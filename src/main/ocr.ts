import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserWindow } from 'electron'
import { isValidCaptureRegion } from './ocr-region'

export type OcrRegion = { x: number; y: number; width: number; height: number }
export type OcrLanguage = 'eng' | 'ara+eng'

function tesseractExecutable(): string {
  const windows = process.env.ProgramFiles
  const installed = windows && join(windows, 'Tesseract-OCR', 'tesseract.exe')
  return installed && existsSync(installed) ? installed : 'tesseract'
}

/**
 * Optional device-only OCR: captures *only* a bounded part of the current
 * reader, pipes it to a user-installed Tesseract, never uploads it anywhere.
 */
export async function ocrVisibleReader(window: BrowserWindow | null, rect: OcrRegion, language: OcrLanguage): Promise<string> {
  if (!window || window.isDestroyed() || !['eng', 'ara+eng'].includes(language)) throw new Error('Reader unavailable')
  const [viewportWidth, viewportHeight] = window.getContentSize()
  if (!isValidCaptureRegion(rect, viewportWidth, viewportHeight)) {
    throw new Error('Invalid OCR screenshot region')
  }
  const image = await window.webContents.capturePage(rect)
  if (image.isEmpty()) throw new Error('Reader screenshot unavailable')
  const png = image.toPNG()
  return new Promise<string>((resolve, reject) => {
    const child = spawn(tesseractExecutable(), ['stdin', 'stdout', '-l', language, '--psm', '6'], {
      stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
    })
    let stdout = ''
    let stderr = ''
    let settled = false
    const finish = (error?: Error): void => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      if (error) reject(error)
      else resolve(stdout.trim())
    }
    const timeout = setTimeout(() => { child.kill(); finish(new Error('OCR timed out after 30 seconds')) }, 30_000)
    child.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString('utf8'); if (stdout.length > 2_000_000) { child.kill(); finish(new Error('OCR output too long')) } })
    child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString('utf8').slice(0, 1000) })
    child.on('error', () => finish(new Error('Install Tesseract OCR with the selected language data to use on-device text recognition.')))
    child.on('close', (code) => finish(code === 0 ? undefined : new Error(stderr.slice(-600) || 'Tesseract OCR failed')))
    child.stdin.on('error', () => { /* The child exit handler reports the failure. */ })
    child.stdin.end(png)
  })
}
