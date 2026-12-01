import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useChapterPages } from '@/lib/reader/useChapterPages'
import { useChapterNav } from '@/lib/reader/useChapterNav'
import { usePreferences } from '@/lib/preferences'
import { PROFILES } from '@/lib/reader/performance'
import { usePreload } from '@/lib/reader/usePreload'
import { saveReadingProgress, useReadingProgress } from '@/lib/reader/useReadingProgress'
import { useLongStrip } from '@/lib/reader/useLongStrip'
import {
  FIT_KEY,
  FITS,
  AUTO_SCROLL_SPEEDS,
  MAX_WIDTHS,
  MAX_WIDTH_KEY,
  MODES,
  MODE_KEY,
  isPaged,
  useReaderSettings,
  type FitMode,
  type MaxWidth,
  type ReaderSettings,
  type ReadingMode,
} from '@/lib/reader/settings'
import { PagedView } from '@/components/reader/PagedView'
import { EndlessView, type ReadingPosition } from '@/components/reader/EndlessView'
import { Button, IconButton } from '@/components/ui'
import { BackIcon, FullscreenIcon } from '@/components/ui/Icons'
import { useT } from '@/lib/i18n'
import { platform } from '@/platform'
import type { WindowState, OcrLanguage } from '@shared/types'
import { readAnchor, saveAnchor } from '@/lib/reader/anchor'

/** The three header selects share one look. */
const EMPTY_PAGES: string[] = []
const CONTROL =
  'shrink-0 rounded-full bg-white/8 px-3 py-1 text-xs text-txt2 outline-none ring-1 ring-inset ring-transparent transition hover:bg-white/14 focus:ring-accent/60'

export function Reader(): React.ReactNode {
  const { mangaId, chapterId } = useParams<{ mangaId: string; chapterId: string }>()
  return <ReaderSession key={`${mangaId}/${chapterId}`} mangaId={mangaId} chapterId={chapterId} />
}

function ReaderSession({ mangaId, chapterId }: { mangaId?: string; chapterId?: string }): React.ReactNode {
  const id = Number(chapterId)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [params, setParams] = useSearchParams()
  const t = useT()
  const [settings, setSettings] = useReaderSettings()
  const profile = PROFILES[usePreferences().performanceMode]
  const [autoPlaying, setAutoPlaying] = useState(false)
  const [jump, setJump] = useState<{ chapterId: number; page: number; nonce: number } | null>(null)
  const readerArea = useRef<HTMLDivElement>(null)
  const [ocrLanguage, setOcrLanguage] = useState<OcrLanguage>('ara+eng')
  const [ocrBusy, setOcrBusy] = useState(false)
  const [ocrOpen, setOcrOpen] = useState(false)
  const [ocrText, setOcrText] = useState('')
  const [ocrError, setOcrError] = useState('')
  const [windowState, setWindowState] = useState<WindowState>({ maximized: false, fullScreen: false })
  const [revealedEdge, setRevealedEdge] = useState<'top' | 'bottom' | null>(null)

  useEffect(() => {
    let mounted = true
    const off = platform.onWindowStateChanged((state) => {
      if (mounted) setWindowState(state)
    })
    void platform.getWindowState().then((state) => {
      if (mounted) setWindowState(state)
    }).catch(() => {
      /* The reader stays usable if the host cannot report its window state. */
    })
    return () => { mounted = false; off() }
  }, [])

  const immersive = windowState.maximized || windowState.fullScreen
  const setFullScreen = useCallback((enabled: boolean): void => {
    void platform.setFullScreen(enabled).then(setWindowState).catch(() => {
      /* Leave existing window state intact if the OS refuses fullscreen. */
    })
  }, [])

  const exitReader = useCallback((): void => {
    if (windowState.fullScreen) setFullScreen(false)
    navigate(`/manga/${mangaId}`)
  }, [windowState.fullScreen, setFullScreen, navigate, mangaId])

  const updateReveal = (event: React.MouseEvent<HTMLDivElement>): void => {
    if (!immersive) return
    const rect = event.currentTarget.getBoundingClientRect()
    const y = event.clientY - rect.top
    const edge = y < 100 ? 'top' : y > rect.height - 85 ? 'bottom' : null
    setRevealedEdge((previous) => previous === edge ? previous : edge)
  }

  const topChrome = immersive
    ? `absolute inset-x-0 top-0 z-30 transition-opacity duration-200 focus-within:pointer-events-auto focus-within:opacity-100 ${revealedEdge === 'top' ? 'opacity-100' : 'pointer-events-none opacity-0'}`
    : 'relative shrink-0'
  const bottomChrome = immersive
    ? `absolute inset-x-0 bottom-0 z-30 transition-opacity duration-200 focus-within:pointer-events-auto focus-within:opacity-100 ${revealedEdge === 'bottom' ? 'opacity-100' : 'pointer-events-none opacity-0'}`
    : 'shrink-0'

  const initialAnchor = useMemo(() => readAnchor(Number(mangaId), id), [mangaId, id])
  const { chapter, pages, index, setIndex, isLoading, error, retry } = useChapterPages(id, initialAnchor?.page)

  const [position, setPosition] = useState<ReadingPosition>({ id, index: 0, count: 0 })
  const onPosition = useCallback((next: ReadingPosition) => {
    setPosition((old) => old.id === next.id && old.index === next.index && old.count === next.count ? old : next)
  }, [])

  // --- Long-strip chapters -------------------------------------------------

  // Webtoons want the opposite defaults from paged manga, and the reader can
  // tell them apart on its own. The guess only stands until the reader
  // disagrees: touching either select hands control back for as long as this
  // title is open.
  const [overridden, setOverridden] = useState(false)
  useEffect(() => {
    setOverridden(false)
  }, [mangaId])

  const manual = params.get('manual') === '1' || overridden
  const flow = params.get('flow') === '1'
  const longStrip = useLongStrip(pages, !flow && !manual)
  const auto = longStrip === true && !manual
  const view: ReaderSettings = flow
    ? { ...settings, mode: 'continuous', fit: manual ? settings.fit : 'width' }
    : auto ? { ...settings, mode: 'continuous', fit: 'width' } : settings

  const continuous = view.mode === 'continuous'
  const waitingForFormat = !flow && !manual && longStrip === null && pages.length > 0
  usePreload(continuous || waitingForFormat ? EMPTY_PAGES : pages, index, profile)
  const autoScrollSpeed = continuous && autoPlaying ? view.autoScrollSpeed : 0
  const setAutoScrollSpeed = (speed: number): void => {
    setSettings({ autoScrollSpeed: speed })
    setAutoPlaying(speed > 0)
  }
  const toggleAutoScroll = useCallback(() => {
    if (view.mode !== 'continuous') return
    if (!view.autoScrollSpeed) setSettings({ autoScrollSpeed: 60 })
    setAutoPlaying((active) => !active)
  }, [view.mode, view.autoScrollSpeed, setSettings])
  const onAnchor = useCallback((chapterId: number, page: number, ratio: number): void => {
    saveAnchor(Number(mangaId), chapterId, page, ratio)
  }, [mangaId])
  const recognizeVisible = async (): Promise<void> => {
    const bounds = readerArea.current?.getBoundingClientRect()
    if (!bounds) return
    setOcrBusy(true)
    setOcrError('')
    try {
      // Capture the art BEFORE opening a dialog that would cover the page.
      const text = await platform.ocrReader({
        x: Math.max(0, Math.floor(bounds.left)),
        y: Math.max(0, Math.floor(bounds.top)),
        width: Math.floor(bounds.width),
        height: Math.floor(bounds.height),
      }, ocrLanguage)
      setOcrText(text)
      setOcrOpen(true)
    } catch (cause) {
      setOcrError(cause instanceof Error ? cause.message : String(cause))
      setOcrOpen(true)
    } finally {
      setOcrBusy(false)
    }
  }
  const active = continuous && position.count ? position : {
    id, index, count: pages.length,
  }
  const progressReady = !isLoading && !waitingForFormat && !error && (!continuous || position.count > 0)
  useReadingProgress(Number(mangaId), active.id, active.index, progressReady ? active.count : 0, !continuous)
  useLayoutEffect(() => {
    if (progressReady && !continuous && pages.length) onAnchor(id, index, 0)
  }, [progressReady, continuous, pages.length, id, index, onAnchor])

  const onComplete = useCallback(async (chapterId: number, count: number): Promise<void> => {
    await saveReadingProgress({ id: chapterId, lastPageRead: count - 1, isRead: true })
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['manga', Number(mangaId)] }),
      qc.invalidateQueries({ queryKey: ['library'] }),
    ])
  }, [qc, mangaId])

  const override = useCallback(
    (patch: Partial<ReaderSettings>) => {
      setOverridden(true)
      setSettings(patch)
      const next = new URLSearchParams(params)
      next.set('manual', '1')
      // Adjusting width or fit must not leave an automatically selected scroll mode.
      if (!patch.mode && continuous) next.set('flow', '1')
      if (patch.mode) {
        next.delete('flow')
        if (patch.mode === 'continuous') next.set('flow', '1')
        if (continuous && position.count) {
          onAnchor(position.id, position.index, 0)
          if (position.id !== id) {
            navigate(`/manga/${mangaId}/chapter/${position.id}?${next}`, { replace: true })
            return
          }
          setIndex(position.index)
        }
      }
      setParams(next, { replace: true })
    },
    [setSettings, params, setParams, continuous, position, onAnchor, id, navigate, mangaId, setIndex],
  )

  // Zoom goes straight to the settings, never through `override`: magnifying a
  // panel says nothing about whether the long-strip guess was right, and
  // treating it as disagreement would throw a webtoon back to paged reading
  // the moment the reader leaned in on something.
  const setZoom = useCallback((zoom: number) => setSettings({ zoom }), [setSettings])

  // --- Navigation ----------------------------------------------------------

  const { prevChapter, nextChapter, goChapter, nextPage, prevPage } = useChapterNav({
    mangaId,
    id,
    chapter,
    pageCount: pages.length,
    search: manual ? '?manual=1' : '',
    index,
    setIndex,
  })

  const siblings = chapter?.manga.chapters.nodes ?? []
  const activeName = active.id === id ? chapter?.name : siblings.find((s) => s.id === active.id)?.name
  const orderedSiblings = useMemo(() => [...siblings].sort((a,b) => a.sourceOrder - b.sourceOrder), [siblings])
  const changeChapter = (chapterId: number) => {
    if (chapterId === active.id) return
    const query = new URLSearchParams(params)
    if (continuous) query.set('flow', '1')
    navigate(`/manga/${mangaId}/chapter/${chapterId}?${query}`, { replace: true })
  }
  const jumpPage = (page: number) => {
    if (!Number.isSafeInteger(page) || page < 0 || page >= active.count) return
    if (continuous) setJump(old => ({ chapterId: active.id, page, nonce: (old?.nonce ?? 0) + 1 }))
    else setIndex(page)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (ocrOpen) { if (e.key === 'Escape') { e.preventDefault(); setOcrOpen(false) }; return }
      // Electron's native View menu already handles F11. Avoid toggling twice.
      if (!platform.isDesktop && e.key === 'F11') {
        e.preventDefault()
        setFullScreen(!windowState.fullScreen)
        return
      }
      // With a form control focused, the arrows belong to it: turning the page
      // while the user adjusts a setting would be two wrong things at once.
      const target = e.target as HTMLElement | null
      if (target && (['SELECT', 'INPUT', 'TEXTAREA', 'BUTTON'].includes(target.tagName) || target.isContentEditable)) return

      // Ctrl+0 is what every other zooming app uses to get back to 100%.
      if (e.ctrlKey && e.key === '0') {
        e.preventDefault()
        setZoom(1)
        return
      }

      const rtl = view.mode === 'paged-rtl'
      if ((e.code === 'KeyA' || e.key.toLowerCase() === 'a') && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey) {
        toggleAutoScroll()
        return
      }
      switch (e.key) {
        case 'ArrowRight':
          if (isPaged(view.mode)) {
            if (rtl) prevPage()
            else nextPage()
          }
          break
        case 'ArrowLeft':
          if (isPaged(view.mode)) {
            if (rtl) nextPage()
            else prevPage()
          }
          break
        case 'ArrowDown':
        case 'PageDown':
          if (isPaged(view.mode)) nextPage()
          break
        case 'ArrowUp':
        case 'PageUp':
          if (isPaged(view.mode)) prevPage()
          break
        case ' ':
          if (isPaged(view.mode)) {
            e.preventDefault()
            nextPage()
          }
          break
        case 'Escape':
          if (windowState.fullScreen) setFullScreen(false)
          else exitReader()
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view.mode, nextPage, prevPage, exitReader, windowState.fullScreen, setFullScreen, setZoom, toggleAutoScroll, ocrOpen])

  // --- Render --------------------------------------------------------------

  if (isLoading || waitingForFormat) {
    return <div className="grid h-full place-items-center text-[13px] text-txt3">{t('reader.loading')}</div>
  }
  if (error) {
    return (
      <div role="alert" className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center text-[13px] text-danger">
        <p>{error.message}</p>
        <div className="flex gap-3"><Button tone="primary" onClick={retry}>{t('gate.retry')}</Button><Button onClick={exitReader}>{t('reader.exit')}</Button></div>
      </div>
    )
  }
  if (pages.length === 0) {
    return <div className="flex h-full flex-col items-center justify-center gap-4 text-[13px] text-txt3">
      <p>{t('reader.noPages')}</p>
      <div className="flex gap-3"><Button tone="primary" onClick={retry}>{t('gate.retry')}</Button><Button onClick={exitReader}>{t('reader.exit')}</Button></div>
    </div>
  }

  return (
    <div
      className="relative flex h-full flex-col bg-black"
      onMouseMove={updateReveal}
      onMouseLeave={() => setRevealedEdge(null)}
    >
      <header className={`${topChrome} flex flex-wrap items-center gap-2 bg-black/85 px-3 py-1.5 backdrop-blur`}>
        <IconButton label={t('reader.exit')} onClick={exitReader}>
          <BackIcon />
        </IconButton>

        <IconButton
          label={windowState.fullScreen ? t('reader.exitFullscreen') : t('reader.enterFullscreen')}
          onClick={() => setFullScreen(!windowState.fullScreen)}
        >
          <FullscreenIcon />
        </IconButton>

        <select className={`${CONTROL} min-w-28 max-w-56 flex-1`} value={active.id} title={activeName}
          aria-label={t('reader.chapterSelect')} onChange={e => changeChapter(Number(e.target.value))}>
          {orderedSiblings.length ? orderedSiblings.map(s => <option key={s.id} value={s.id}>{s.name}</option>) : <option value={active.id}>{activeName}</option>}
        </select>

        {platform.isDesktop ? (
          <div className="flex shrink-0 items-center gap-1">
            <select aria-label={t('reader.ocr.language')} className={CONTROL} value={ocrLanguage} onChange={(event) => setOcrLanguage(event.target.value as OcrLanguage)}>
              <option value="ara+eng">{t('reader.ocr.arabic')}</option>
              <option value="eng">{t('reader.ocr.english')}</option>
            </select>
            <button type="button" disabled={ocrBusy} className={CONTROL} onClick={() => void recognizeVisible()}>{ocrBusy ? t('reader.ocr.busy') : t('reader.ocr.button')}</button>
          </div>
        ) : null}

        <select
          aria-label={t(MODE_KEY[view.mode])}
          value={view.mode}
          onChange={(e) => override({ mode: e.target.value as ReadingMode })}
          title={auto ? t('reader.autoLongStrip') : undefined}
          className={CONTROL}
        >
          {MODES.map((m) => (
            <option key={m} value={m}>
              {t(MODE_KEY[m])}
            </option>
          ))}
        </select>

        <select
          aria-label={t(FIT_KEY[view.fit])}
          value={view.fit}
          onChange={(e) => override({ fit: e.target.value as FitMode })}
          title={auto ? t('reader.autoLongStrip') : undefined}
          className={CONTROL}
        >
          {FITS.map((f) => (
            <option key={f} value={f}>
              {t(FIT_KEY[f])}
            </option>
          ))}
        </select>

        {view.fit === 'width' ? (
          <select
            aria-label={t(MAX_WIDTH_KEY[view.maxWidth])}
            value={view.maxWidth}
            onChange={(e) => override({ maxWidth: e.target.value as MaxWidth })}
            className={CONTROL}
          >
            {MAX_WIDTHS.map((w) => (
              <option key={w} value={w}>
                {t(MAX_WIDTH_KEY[w])}
              </option>
            ))}
          </select>
        ) : null}

        {continuous ? (
          <select
            value={autoScrollSpeed}
            onChange={(e) => setAutoScrollSpeed(Number(e.target.value))}
            title={t('reader.scroll.hint')}
            aria-label={t('reader.scroll.hint')}
            className={CONTROL}
          >
            {AUTO_SCROLL_SPEEDS.map((speed) => (
              <option key={speed} value={speed}>
                {speed === 0 ? t('reader.scroll.off') : t('reader.scroll.speed', { n: speed })}
              </option>
            ))}
          </select>
        ) : null}

        {/* Only once it is off 100%: a control that always reads "100%" is
            noise, and its absence is the answer to "why is the page huge". */}
        {view.zoom === 1 ? null : (
          <button
            onClick={() => setZoom(1)}
            title={t('reader.zoomReset')}
            className={`${CONTROL} tnum`}
          >
            {Math.round(view.zoom * 100)}%
          </button>
        )}

        <label className="tnum flex shrink-0 items-center gap-1 text-xs text-txt2" title={t('reader.jumpPage')}>
          <select aria-label={t('reader.jumpPage')} className={CONTROL} value={active.index}
            onChange={e => jumpPage(Number(e.target.value))}>
            {Array.from({ length: active.count }, (_, page) => <option key={page} value={page}>{page + 1}</option>)}
          </select>
          / {active.count}
        </label>

        {/* Where I am in the chapter, without taking a row of its own. */}
        <div
          className="absolute inset-x-0 bottom-0 h-px bg-accent transition-[width]"
          style={{ width: `${((active.index + 1) / (active.count || 1)) * 100}%` }}
          aria-hidden="true"
        />
      </header>

      <div ref={readerArea} className="min-h-0 flex-1">
        {isPaged(view.mode) ? (
          <PagedView
            pages={pages}
            index={index}
            mode={view.mode}
            fit={view.fit}
            maxWidth={view.maxWidth}
            zoom={view.zoom}
            onZoom={setZoom}
            onPrev={prevPage}
            onNext={nextPage}
          />
        ) : (
          <EndlessView
            key={id}
            first={{ id, name: chapter?.name ?? '', sourceOrder: siblings.find((s) => s.id === id)?.sourceOrder ?? 0, pages }}
            siblings={siblings}
            restoredIndex={index}
            fit={view.fit}
            maxWidth={view.maxWidth}
            zoom={view.zoom}
            onZoom={setZoom}
            onPosition={onPosition}
            onComplete={onComplete}
            onAnchor={onAnchor}
            restoredAnchor={initialAnchor}
            autoScrollSpeed={autoScrollSpeed}
            jump={jump}
            profile={profile}
          />
        )}
      </div>

      {continuous ? (
        <footer className={`${bottomChrome} bg-black/85 px-4 py-1.5 text-center text-xs text-txt3`}>
          {t('reader.endless.hint')}
        </footer>
      ) : <footer className={`${bottomChrome} flex items-center justify-between bg-black/85 px-4 py-1.5 text-xs backdrop-blur`}>
        <button
          onClick={() => goChapter(prevChapter)}
          disabled={!prevChapter}
          className="rounded-full px-2 py-1 text-txt3 transition hover:bg-white/10 hover:text-accent disabled:pointer-events-none disabled:opacity-30"
        >
          {t('reader.prevChapter')}
        </button>
        <button
          onClick={() => goChapter(nextChapter)}
          disabled={!nextChapter}
          className="rounded-full px-2 py-1 text-txt3 transition hover:bg-white/10 hover:text-accent disabled:pointer-events-none disabled:opacity-30"
        >
          {t('reader.nextChapter')}
        </button>
      </footer>}
      {ocrOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-5" role="presentation">
          <section role="dialog" aria-modal="true" aria-label={t('reader.ocr.title')} className="w-full max-w-xl rounded-panel border border-line bg-raised p-5 text-txt">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-semibold">{t('reader.ocr.title')}</h2>
              <button className="rounded-lg px-3 py-1 text-txt2 hover:text-txt" onClick={() => setOcrOpen(false)}>✕</button>
            </div>
            {ocrError ? <p role="alert" className="mb-3 text-xs text-danger">{ocrError}</p> : null}
            <textarea className="h-48 w-full resize-y rounded-lg border border-line bg-bg p-3 text-sm" value={ocrText} dir="auto" onChange={(event) => setOcrText(event.target.value)} placeholder={t('reader.ocr.empty')} />
            <p className="mt-2 text-xs leading-relaxed text-txt3">{t('reader.ocr.privacy')}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void navigator.clipboard.writeText(ocrText)} disabled={!ocrText} className="rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-ink disabled:opacity-50">{t('reader.ocr.copy')}</button>
              <button type="button" disabled={!ocrText} onClick={() => {
                if (!window.confirm(t('reader.ocr.translationConsent'))) return
                window.open(`https://translate.google.com/?sl=auto&tl=ar&text=${encodeURIComponent(ocrText.slice(0, 4000))}`, '_blank', 'noopener')
              }} className="rounded-full border border-line px-4 py-2 text-xs text-txt2 disabled:opacity-50">{t('reader.ocr.translate')}</button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  )
}
