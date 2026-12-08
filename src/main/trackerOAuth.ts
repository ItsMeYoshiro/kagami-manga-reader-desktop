import { randomBytes } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { shell } from 'electron'
import {
  buildTrackerOAuthUrl,
  isSafeHttpsUrl,
  verifyTrackerOAuthCallback,
} from '../shared/trackerOAuth'
import type { TrackerOAuthResult } from '../shared/types'

const CALLBACK_PATH = '/tracker/oauth'
/** Enough time to complete 2FA / passkey sign-in, short enough not to leave a socket behind. */
const TIMEOUT_MS = 5 * 60 * 1000
const AUTH_URL_TIMEOUT_MS = 10_000

const AUTH_URL_QUERY = `query TrackerAuthUrl($id: Int!) {
  tracker(id: $id) {
    id
    authUrl
  }
}`

const RESPONSE_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
} as const

function renderPage(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${title} — Kagami</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c0b0f;color:#eceaf3;font:14px/1.6 system-ui,-apple-system,sans-serif;padding:24px}
  main{max-width:420px;background:#1b1a21;border:1px solid #2e2c38;border-radius:14px;padding:24px 26px}
  h1{margin:0 0 8px;font-size:17px;font-weight:600}
  p{margin:0;color:#b2aec2}
</style>
</head>
<body><main><h1>${title}</h1><p>${body}</p></main></body>
</html>`
}

async function fetchTrackerAuthUrl(
  trackerId: number,
  serverBaseUrl: string,
  signal: AbortSignal,
): Promise<{ ok: true; authUrl: string | null } | { ok: false; detail: string }> {
  const timeout = AbortSignal.timeout(AUTH_URL_TIMEOUT_MS)
  const combined = AbortSignal.any([signal, timeout])
  const res = await fetch(`${serverBaseUrl}/api/graphql`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: AUTH_URL_QUERY, variables: { id: trackerId } }),
    signal: combined,
  })
  if (!res.ok) {
    return { ok: false, detail: `Server responded with HTTP ${res.status}` }
  }
  const payload = (await res.json()) as {
    data?: { tracker?: { authUrl?: string | null } | null }
    errors?: Array<{ message?: string }>
  }
  if (payload.errors && payload.errors.length > 0) {
    return { ok: false, detail: payload.errors[0]?.message ?? 'Failed to fetch authorization URL' }
  }
  return { ok: true, authUrl: payload.data?.tracker?.authUrl ?? null }
}

/**
 * Runs a scoped, single-use localhost OAuth callback listener for one tracker
 * sign-in attempt.
 *
 * The renderer only passes a numeric `trackerId`; this class resolves the
 * tracker's `authUrl` directly from the local Suwayomi server so no arbitrary
 * URL-opening or port-binding capability is exposed over IPC.
 *
 * Security invariants:
 *  - binds strictly to `127.0.0.1` on an OS-assigned ephemeral port;
 *  - rejects any non-HTTPS `authUrl` before invoking `shell.openExternal`;
 *  - embeds a 128-bit cryptographic nonce in `state` and rejects callbacks whose
 *    nonce does not match, blocking local cross-site callback injection;
 *  - tears down immediately on first valid callback, explicit cancel, timeout,
 *    or app quit; never logs callback URLs or OAuth tokens.
 */
export class TrackerOAuthFlow {
  private seq = 0
  private pendingFetch: AbortController | null = null
  private active: {
    server: Server
    timer: ReturnType<typeof setTimeout>
    finish: (result: TrackerOAuthResult) => void
  } | null = null

  cancel(): void {
    this.seq += 1
    if (this.pendingFetch) {
      this.pendingFetch.abort()
      this.pendingFetch = null
    }
    const current = this.active
    if (!current) return
    this.active = null
    clearTimeout(current.timer)
    current.server.close()
    current.finish({ ok: false, reason: 'cancelled' })
  }

  async start(
    trackerId: number,
    serverBaseUrl: string,
    onComplete?: () => void,
  ): Promise<TrackerOAuthResult> {
    if (!Number.isInteger(trackerId) || trackerId <= 0) {
      return { ok: false, reason: 'failed', detail: 'Invalid tracker ID' }
    }

    // Only one sign-in flow at a time so stale ports never pile up.
    this.cancel()
    const attempt = this.seq

    const controller = new AbortController()
    this.pendingFetch = controller
    let authUrl: string | null
    try {
      const fetched = await fetchTrackerAuthUrl(trackerId, serverBaseUrl, controller.signal)
      if (this.pendingFetch === controller) this.pendingFetch = null
      if (attempt !== this.seq) return { ok: false, reason: 'cancelled' }
      if (!fetched.ok) return { ok: false, reason: 'failed', detail: fetched.detail }
      authUrl = fetched.authUrl
    } catch (err) {
      if (this.pendingFetch === controller) this.pendingFetch = null
      if (attempt !== this.seq || controller.signal.aborted) {
        return { ok: false, reason: 'cancelled' }
      }
      return {
        ok: false,
        reason: 'failed',
        detail: err instanceof Error ? err.message : 'Failed to reach local server',
      }
    }

    if (!authUrl) {
      return { ok: false, reason: 'not_oauth' }
    }
    if (!isSafeHttpsUrl(authUrl)) {
      return { ok: false, reason: 'failed', detail: 'Invalid tracker authorization URL' }
    }

    const nonce = randomBytes(16).toString('hex')
    const targetAuthUrl = authUrl

    return new Promise<TrackerOAuthResult>((resolve) => {
      let settled = false
      const settle = (result: TrackerOAuthResult): void => {
        if (settled) return
        settled = true
        if (this.active?.server === server) {
          clearTimeout(this.active.timer)
          this.active = null
        }
        server.close()
        resolve(result)
      }

      const server = createServer((req, res) => {
        if (req.method !== 'GET' || !req.url) {
          res.writeHead(404, RESPONSE_HEADERS)
          res.end(renderPage('Not found', 'You can close this tab and return to Kagami.'))
          return
        }

        const addr = server.address() as AddressInfo | null
        const port = addr?.port ?? 0
        const fullUrl = `http://127.0.0.1:${port}${req.url}`

        let pathname = ''
        try {
          pathname = new URL(fullUrl).pathname
        } catch {
          res.writeHead(400, RESPONSE_HEADERS)
          res.end(renderPage('Invalid request', 'You can close this tab and return to Kagami.'))
          return
        }

        if (pathname !== CALLBACK_PATH) {
          res.writeHead(404, RESPONSE_HEADERS)
          res.end(renderPage('Not found', 'You can close this tab and return to Kagami.'))
          return
        }

        const check = verifyTrackerOAuthCallback(fullUrl, nonce)
        if (!check.ok) {
          if (check.reason === 'nonce_mismatch' || check.reason === 'invalid_url') {
            // Keep waiting: an unrelated local request must not abort the user's real sign-in.
            res.writeHead(400, RESPONSE_HEADERS)
            res.end(
              renderPage(
                'Unexpected callback',
                'This sign-in link does not match an active Kagami request.',
              ),
            )
            return
          }

          res.writeHead(200, RESPONSE_HEADERS)
          res.end(
            renderPage(
              'Sign-in did not complete',
              'You can close this tab and check Kagami for details.',
            ),
          )
          settle({ ok: false, reason: 'failed', detail: check.error })
          return
        }

        res.writeHead(200, RESPONSE_HEADERS)
        res.end(
          renderPage(
            'Signed in',
            'Authorization was handed back to Kagami. You can close this tab now.',
          ),
        )
        onComplete?.()
        settle({ ok: true, callbackUrl: fullUrl })
      })

      server.on('error', (err) => {
        settle({ ok: false, reason: 'failed', detail: err.message })
      })

      const timer = setTimeout(() => {
        settle({ ok: false, reason: 'timeout' })
      }, TIMEOUT_MS)

      this.active = { server, timer, finish: settle }

      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo | null
        if (!addr || !addr.port) {
          settle({ ok: false, reason: 'failed', detail: 'Could not bind local OAuth callback port' })
          return
        }

        let launchUrl: string
        try {
          launchUrl = buildTrackerOAuthUrl(targetAuthUrl, {
            redirectUrl: `http://127.0.0.1:${addr.port}${CALLBACK_PATH}`,
            clientName: 'Kagami',
            trackerId,
            nonce,
          })
        } catch (err) {
          settle({ ok: false, reason: 'failed', detail: (err as Error).message })
          return
        }

        void shell.openExternal(launchUrl).catch((err) => {
          settle({ ok: false, reason: 'failed', detail: (err as Error).message })
        })
      })
    })
  }
}
