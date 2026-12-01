/** Reject malformed or huge imports before they reach the local server. */
export function isSupportedBackupFile(name: string, size: number): boolean {
  return /\.(tachibk|zip)$/i.test(name) && Number.isSafeInteger(size) && size > 0 && size <= 128 * 1024 * 1024
}
