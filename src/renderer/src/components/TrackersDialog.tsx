import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import {
  LOGIN_TRACKER_CREDENTIALS_MUTATION,
  LOGIN_TRACKER_OAUTH_MUTATION,
  LOGOUT_TRACKER_MUTATION,
  TRACKER_AUTH_URL_QUERY,
} from '@/lib/gql/operations/trackers'
import type {
  LoginTrackerCredentialsMutation,
  LoginTrackerOAuthMutation,
  LogoutTrackerMutation,
  TrackerAuthUrlQuery,
} from '@/lib/gql/generated/graphql'
import { useTrackers } from '@/lib/queries'
import { platform } from '@/platform'
import { isSafeHttpsUrl, normalizeManualCallbackUrl } from '@shared/trackerOAuth'
import { TrackerIcon } from '@/components/TrackerIcon'
import { Button, Chip, ErrorNote } from '@/components/ui'
import { errorMessage } from '@/lib/format'
import { useT } from '@/lib/i18n'

type ActiveFlow =
  | { kind: 'credentials'; trackerId: number }
  | { kind: 'oauth'; trackerId: number; authUrl: string | null; manual: boolean }

const INPUT =
  'w-full rounded-card bg-bg/70 px-3 py-2 text-xs text-txt outline-none ring-1 ring-inset ring-line transition placeholder:text-txt3 focus:ring-accent/60'

/**
 * Connects and disconnects whatever tracking accounts the local Suwayomi
 * server exposes (AniList, Bangumi, Kitsu, MangaUpdates, MyAnimeList,
 * Shikimori, etc.).
 *
 * Credentials and OAuth callbacks go straight to the local Suwayomi server and
 * are never saved in Kagami's own storage. On desktop, the main process
 * resolves `authUrl` directly by numeric `trackerId` so no arbitrary URL or
 * port-binding IPC is exposed to the renderer.
 */
export function TrackersDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}): React.ReactNode {
  const t = useT()
  const qc = useQueryClient()
  const dialog = useRef<HTMLDialogElement>(null)
  const trackers = useTrackers()

  const [flow, setFlow] = useState<ActiveFlow | null>(null)
  const [startingId, setStartingId] = useState<number | null>(null)
  const [waitingBrowser, setWaitingBrowser] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [manualUrl, setManualUrl] = useState('')
  const [notice, setNotice] = useState('')

  // Ignore late OAuth responses if the user cancelled or closed the dialog.
  const attemptSeq = useRef(0)

  const clearFlow = (): void => {
    attemptSeq.current += 1
    setFlow(null)
    setStartingId(null)
    setWaitingBrowser(false)
    setUsername('')
    setPassword('')
    setManualUrl('')
    setNotice('')
    void platform.cancelTrackerOAuth()
  }

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) {
      clearFlow()
      d.close()
    }
  }, [open])

  useEffect(
    () => () => {
      void platform.cancelTrackerOAuth()
    },
    [],
  )

  const invalidate = (): void => {
    void qc.invalidateQueries({ queryKey: ['trackers'] })
    void qc.invalidateQueries({ queryKey: ['trackRecords'] })
  }

  const oauthLogin = useMutation({
    mutationFn: (vars: { trackerId: number; callbackUrl: string }) =>
      request<LoginTrackerOAuthMutation>(LOGIN_TRACKER_OAUTH_MUTATION, vars),
    onSuccess: () => {
      clearFlow()
      invalidate()
    },
    onError: (err) => {
      setNotice(t('trackers.signInFailed', { error: errorMessage(err) }))
    },
  })

  const credentialsLogin = useMutation({
    mutationFn: (vars: { trackerId: number; username: string; password: string }) =>
      request<LoginTrackerCredentialsMutation>(LOGIN_TRACKER_CREDENTIALS_MUTATION, vars),
    onSuccess: () => {
      clearFlow()
      invalidate()
    },
    onError: (err) => {
      setPassword('')
      setNotice(t('trackers.signInFailed', { error: errorMessage(err) }))
    },
  })

  const logout = useMutation({
    mutationFn: (trackerId: number) =>
      request<LogoutTrackerMutation>(LOGOUT_TRACKER_MUTATION, { trackerId }),
    onSuccess: invalidate,
    onError: (err) => {
      setNotice(t('trackers.signOutFailed', { error: errorMessage(err) }))
    },
  })

  const startSignIn = async (trackerId: number, alreadyLoggedIn: boolean): Promise<void> => {
    clearFlow()
    const seq = attemptSeq.current
    setStartingId(trackerId)

    try {
      // Suwayomi returns `authUrl: null` while `isLoggedIn` is true, even when
      // the token is expired. Clear the stale session first so OAuth trackers
      // produce a fresh authorization link instead of looking like credentials.
      if (alreadyLoggedIn) {
        await request<LogoutTrackerMutation>(LOGOUT_TRACKER_MUTATION, { trackerId })
        if (attemptSeq.current !== seq) return
        invalidate()
      }
    } catch (err) {
      if (attemptSeq.current !== seq) return
      setStartingId(null)
      setNotice(t('trackers.signInFailed', { error: errorMessage(err) }))
      return
    }

    if (platform.isDesktop) {
      setStartingId(null)
      setFlow({ kind: 'oauth', trackerId, authUrl: null, manual: false })
      setWaitingBrowser(true)
      const result = await platform.startTrackerOAuth(trackerId)
      if (attemptSeq.current !== seq) return
      setWaitingBrowser(false)

      if (result.ok) {
        oauthLogin.mutate({ trackerId, callbackUrl: result.callbackUrl })
        return
      }
      if (result.reason === 'not_oauth') {
        setFlow({ kind: 'credentials', trackerId })
        return
      }
      if (result.reason === 'cancelled') return
      if (result.reason === 'timeout') {
        setNotice(t('trackers.oauthTimeout'))
        setFlow({ kind: 'oauth', trackerId, authUrl: null, manual: true })
        return
      }
      setNotice(
        t('trackers.signInFailed', {
          error: result.detail ?? t('error.unknown'),
        }),
      )
      setFlow({ kind: 'oauth', trackerId, authUrl: null, manual: true })
      return
    }

    // Browser mode fallback: fetch `authUrl` directly and let the user copy
    // the redirected URL back into the manual callback field.
    let authUrl: string | null = null
    try {
      const res = await request<TrackerAuthUrlQuery>(TRACKER_AUTH_URL_QUERY, { id: trackerId })
      authUrl = res.tracker.authUrl ?? null
    } catch (err) {
      if (attemptSeq.current !== seq) return
      setStartingId(null)
      setNotice(t('trackers.signInFailed', { error: errorMessage(err) }))
      return
    }

    if (attemptSeq.current !== seq) return
    setStartingId(null)

    if (!authUrl) {
      setFlow({ kind: 'credentials', trackerId })
      return
    }

    if (!isSafeHttpsUrl(authUrl)) {
      setNotice(t('trackers.invalidAuthUrl'))
      return
    }

    setFlow({ kind: 'oauth', trackerId, authUrl, manual: true })
  }

  const submitManualCallback = (trackerId: number): void => {
    const normalized = normalizeManualCallbackUrl(manualUrl)
    if (!normalized) {
      setNotice(t('trackers.manualInvalid'))
      return
    }
    setNotice('')
    attemptSeq.current += 1
    setWaitingBrowser(false)
    void platform.cancelTrackerOAuth()
    oauthLogin.mutate({ trackerId, callbackUrl: normalized })
  }

  const busy = oauthLogin.isPending || credentialsLogin.isPending || logout.isPending
  const handleClose = (): void => {
    if (busy) return
    clearFlow()
    onClose()
  }

  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        if (busy) {
          e.preventDefault()
          return
        }
        clearFlow()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) handleClose()
      }}
      className="m-auto w-full max-w-lg rounded-panel bg-raised p-6 text-txt shadow-2xl shadow-black/70 ring-1 ring-line backdrop:bg-black/60"
    >
      <div className="space-y-4">
        <div>
          <h2 className="font-display text-base font-medium text-txt">{t('trackers.title')}</h2>
          <p className="mt-1 text-xs leading-relaxed text-txt3">{t('trackers.hint')}</p>
        </div>

        {notice ? <p className="rounded-card bg-danger/12 px-3 py-2 text-xs text-danger">{notice}</p> : null}

        {trackers.isLoading ? (
          <p className="py-4 text-xs text-txt3">{t('trackers.loading')}</p>
        ) : trackers.error ? (
          <ErrorNote>{errorMessage(trackers.error)}</ErrorNote>
        ) : (trackers.data?.length ?? 0) === 0 ? (
          <p className="py-4 text-xs text-txt3">{t('trackers.empty')}</p>
        ) : (
          <ul className="max-h-[55vh] space-y-2 overflow-y-auto pe-1">
            {trackers.data?.map((tracker) => {
              const active = flow?.trackerId === tracker.id
              const starting = startingId === tracker.id
              const connected = tracker.isLoggedIn && !tracker.isTokenExpired
              const expired = tracker.isLoggedIn && tracker.isTokenExpired

              return (
                <li
                  key={tracker.id}
                  className="rounded-card bg-bg/50 px-3.5 py-3 ring-1 ring-inset ring-line/60"
                >
                  <div className="flex items-center gap-3">
                    <TrackerIcon icon={tracker.icon} name={tracker.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-txt">{tracker.name}</p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        {connected ? (
                          <Chip tone="accent">{t('trackers.connected')}</Chip>
                        ) : expired ? (
                          <Chip tone="warning">{t('trackers.expired')}</Chip>
                        ) : (
                          <span className="text-[11px] text-txt3">{t('trackers.notConnected')}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {connected ? (
                        <Button
                          small
                          tone="ghost"
                          disabled={busy || starting}
                          onClick={() => logout.mutate(tracker.id)}
                        >
                          {t('trackers.signOut')}
                        </Button>
                      ) : (
                        <>
                          {expired ? (
                            <Button
                              small
                              tone="ghost"
                              disabled={busy || starting}
                              onClick={() => logout.mutate(tracker.id)}
                            >
                              {t('trackers.signOut')}
                            </Button>
                          ) : null}
                          <Button
                            small
                            tone="primary"
                            disabled={busy || starting}
                            onClick={() => void startSignIn(tracker.id, tracker.isLoggedIn)}
                          >
                            {starting
                              ? t('trackers.starting')
                              : expired
                                ? t('trackers.reconnect')
                                : t('trackers.signIn')}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {active && flow.kind === 'credentials' ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        credentialsLogin.mutate({
                          trackerId: tracker.id,
                          username: username.trim(),
                          password,
                        })
                      }}
                      className="mt-3 space-y-2 border-t border-line/70 pt-3"
                    >
                      <input
                        type="text"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder={t('trackers.username')}
                        className={INPUT}
                      />
                      <input
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t('trackers.password')}
                        className={INPUT}
                      />
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <Button small onClick={clearFlow} disabled={credentialsLogin.isPending}>
                          {t('trackers.cancel')}
                        </Button>
                        <Button
                          small
                          tone="primary"
                          type="submit"
                          disabled={
                            credentialsLogin.isPending || !username.trim() || password.length === 0
                          }
                        >
                          {credentialsLogin.isPending
                            ? t('trackers.signingIn')
                            : t('trackers.signIn')}
                        </Button>
                      </div>
                    </form>
                  ) : null}

                  {active && flow.kind === 'oauth' ? (
                    <div className="mt-3 space-y-2.5 border-t border-line/70 pt-3 text-xs">
                      {waitingBrowser ? (
                        <div className="space-y-2">
                          <p className="leading-relaxed text-txt2">
                            {t('trackers.oauthWaiting', { name: tracker.name })}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <Button small onClick={clearFlow}>
                              {t('trackers.cancel')}
                            </Button>
                            {!flow.manual ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setFlow((prev) =>
                                    prev && prev.kind === 'oauth' ? { ...prev, manual: true } : prev,
                                  )
                                }
                                className="text-[11px] text-txt3 underline-offset-2 hover:text-txt hover:underline"
                              >
                                {t('trackers.manualToggle')}
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ) : null}

                      {flow.manual ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault()
                            submitManualCallback(tracker.id)
                          }}
                          className="space-y-2"
                        >
                          <p className="leading-relaxed text-txt3">{t('trackers.manualHint')}</p>
                          {flow.authUrl ? (
                            <a
                              href={flow.authUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-block text-xs font-medium text-accent hover:underline"
                            >
                              {t('trackers.openAuthPage', { name: tracker.name })}
                            </a>
                          ) : null}
                          <input
                            type="url"
                            value={manualUrl}
                            onChange={(e) => setManualUrl(e.target.value)}
                            placeholder={t('trackers.manualPlaceholder')}
                            className={INPUT}
                          />
                          <div className="flex items-center justify-end gap-2">
                            {!waitingBrowser && !flow.authUrl ? (
                              <Button
                                small
                                tone="ghost"
                                onClick={() => void startSignIn(tracker.id, tracker.isLoggedIn)}
                                disabled={busy || starting}
                                className="me-auto"
                              >
                                {t('gate.retry')}
                              </Button>
                            ) : null}
                            <Button small onClick={clearFlow} disabled={oauthLogin.isPending}>
                              {t('trackers.cancel')}
                            </Button>
                            <Button
                              small
                              tone="primary"
                              type="submit"
                              disabled={oauthLogin.isPending || manualUrl.trim().length === 0}
                            >
                              {oauthLogin.isPending
                                ? t('trackers.signingIn')
                                : t('trackers.completeSignIn')}
                            </Button>
                          </div>
                        </form>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}

        <div className="flex justify-end border-t border-line/70 pt-3">
          <Button disabled={busy} onClick={handleClose}>
            {t('backup.close')}
          </Button>
        </div>
      </div>
    </dialog>
  )
}
