/** FlareSolverr and compatible Byparr expose a local readiness message. */
export function isSolverReadyResponse(body: string): boolean {
  return /\b(?:FlareSolverr|Byparr) is ready\b/i.test(body)
}

/** Never replace a deliberately configured non-default solver endpoint. */
export function mayAutoConfigureSolver(value: string | null | undefined): boolean {
  if (!value?.trim()) return true
  try {
    const url = new URL(value)
    return url.protocol === 'http:' && url.port === '8191' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
      (url.pathname === '/' || url.pathname === '') && !url.search && !url.hash &&
      !url.username && !url.password
  } catch { return false }
}

export function solverProcessEnv(parent: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return { ...parent, HOST: '127.0.0.1', PORT: '8191', HEADLESS: 'true', LOG_LEVEL: 'info' }
}
