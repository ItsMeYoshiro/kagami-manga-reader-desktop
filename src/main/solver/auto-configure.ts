import { existsSync, writeFileSync } from 'node:fs'
import { mayAutoConfigureSolver } from './policy'
import { MANAGED_SOLVER_URL } from './manager'

type SettingsResponse = {
  data?: {
    settings?: { flareSolverrEnabled?: boolean | null; flareSolverrUrl?: string | null }
    setSettings?: { settings?: { flareSolverrEnabled?: boolean | null; flareSolverrUrl?: string | null } }
  }
  errors?: { message: string }[]
}

/**
 * Opt the bundled Suwayomi backend into the bundled local service once.
 * A marker preserves a later manual switch-off; a custom solver URL is never
 * rewritten. External Suwayomi instances are excluded by the caller.
 */
export async function autoConfigureBundledSolver(serverUrl: string, marker: string): Promise<boolean> {
  if (existsSync(marker)) return true
  const endpoint = new URL('/api/graphql', serverUrl)
  if (endpoint.protocol !== 'http:' || endpoint.hostname !== '127.0.0.1' || endpoint.port !== '4567') {
    throw new Error('Only the Kagami-managed Suwayomi backend may be auto-configured.')
  }
  const execute = async (query: string): Promise<SettingsResponse> => {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(6000),
    })
    if (!response.ok) throw new Error(`Suwayomi settings returned HTTP ${response.status}`)
    const result = await response.json() as SettingsResponse
    if (result.errors?.length) throw new Error(result.errors[0].message)
    return result
  }
  const current = (await execute('{ settings { flareSolverrEnabled flareSolverrUrl } }')).data?.settings
  if (!current || !mayAutoConfigureSolver(current.flareSolverrUrl)) return false
  if (!current.flareSolverrEnabled || current.flareSolverrUrl !== MANAGED_SOLVER_URL) {
    const updated = await execute(`mutation {
      setSettings(input: { settings: {
        flareSolverrEnabled: true
        flareSolverrUrl: "${MANAGED_SOLVER_URL}"
      } }) { settings { flareSolverrEnabled flareSolverrUrl } }
    }`)
    if (!updated.data?.setSettings?.settings?.flareSolverrEnabled) throw new Error('Suwayomi did not enable the local solver.')
  }
  writeFileSync(marker, 'Bundled FlareSolverr configured once. User preferences are now respected.\n')
  return true
}
