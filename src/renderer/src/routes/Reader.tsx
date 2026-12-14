import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { SAVE_PROGRESS_MUTATION } from '@/lib/gql/operations/reader'
import { UPDATE_CHAPTER_MUTATION } from '@/lib/gql/operations/manga'
import type { UpdateChapterMutation } from '@/lib/gql/generated/graphql'
import { syncTrackProgress } from '@/lib/trackers/sync'
import { useIncognito } from '@/lib/incognito'
import { isIncognitoForSource } from '@/lib/incognitoRules'
import { readAnchor, saveAnchor } from '@/lib/reader/anchor'
import { useChapterPages } from '@/lib/reader/useChapterPages'
import { useFullScreen } from '@/lib/reader/useFullScreen'
import { platform } from '@/platform'
import { useChapterNav } from '@/lib/reader/useChapterNav'
import { usePreload } from '@/lib/reader/usePreload'
import { useReadingProgress } from '@/lib/reader/useReadingProgress'
import { useLongStrip } from '@/lib/reader/useLongStrip'
import { stepZoom, zoomActionForKey } from '@/lib/reader/zoom'
import {
  FIT_KEY,
  FITS,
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
import { ContinuousView } from '@/components/reader/ContinuousView'
import { EndlessView, type ReadingPosition } from '@/components/reader/EndlessView'
import { IconButton } from '@/components/ui'
import { BackIcon, BookmarkIcon, ExitFullscreenIcon, FullscreenIcon, IncognitoIcon } from '@/components/ui/Icons'
import { useT } from '@/lib/i18n'

/** The three header selects share one look. */
const CONTROL =
  'shrink-0 rounded-full bg-white/8 px-3 py-1 text-xs text-txt2 outline-none ring-1 ring-inset ring-transparent transition hover:bg-white/14 focus:ring-accent/60'

export function Reader(): React.ReactNode {
  const { mangaId, chapterId } = useParams<{ mangaId: string; chapterId: string }>()
  const id = Number(chapterId)
  const manga = Number(mangaId)
  const navigate = useNavigate()
  const location = useLocation()
  const qc = useQueryClient()
  const t = useT()
  const [settings, setSettings] = useReaderSettings()
  const incognitoState = useIncognito()

  const { chapter, pages, index, setIndex, isLoading, error } = useChapterPages(id)
  const incognito = isIncognitoForSource(incognitoState, chapter?.manga.sourceId)

  usePreload(pages, index)

  // --- Long-strip chapters -------------------------------------------------

  // Webtoons want the opposite defaults from paged manga, and the reader can
  // tell them apart on its own. The guess only stands until the reader
  // disagrees: touching either select hands control back for as long as this
  // title is open.
  const longStrip = useLongStrip(pages)
  const [overridden, setOverridden] = useState(false)
  useEffect(() => {
    setOverridden(false)
  }, [mangaId])

  const auto = longStrip === true && !overridden
  // A reader already scrolling vertically keeps their mode (endless stays
  // endless); only paged reading is switched, and the fit always goes to width.
  const view: ReaderSettings = auto
    ? { ...settings, mode: isPaged(settings.mode) ? 'continuous' : settings.mode, fit: 'width' }
    : settings

  const override = useCallback(
    (patch: Partial<ReaderSettings>) => {
      setOverridden(true)
      setSettings(patch)
    },
    [setSettings],
  )

  // Zoom goes straight to the settings, never through `override`: magnifying a
  // panel says nothing about whether the long-strip guess was right, and
  // treating it as disagreement would throw a webtoon back to paged reading
  // the moment the reader leaned in on something.
  const setZoom = useCallback((zoom: number) => setSettings({ zoom }), [setSettings])
  const zoomNow = useRef(view.zoom)
  zoomNow.current = view.zoom

  // --- Endless reading -----------------------------------------------------

  // The endless view runs on into later chapters without changing the route,
  // so the chapter on screen is whatever it last reported, not `id`.
  const endless = view.mode === 'endless'
  const [position, setPosition] = useState<ReadingPosition | null>(null)
  useEffect(() => setPosition(null), [id])
  const onPosition = useCallback((next: ReadingPosition) => {
    setPosition((old) =>
      old && old.id === next.id && old.index === next.index && old.count === next.count ? old : next,
    )
  }, [])
  const active = endless && position ? position : { id, index, count: pages.length }

  // Optimistic local map keyed by chapter ID so bookmarking feels instant in
  // both single-chapter and Endless views while Suwayomi persists it.
  const [bookmarkOverrides, setBookmarkOverrides] = useState<Map<number, boolean>>(() => new Map())
  useEffect(() => {
    setBookmarkOverrides(new Map())
  }, [mangaId])

  const serverBookmarked =
    active.id === id
      ? (chapter?.isBookmarked ?? false)
      : (chapter?.manga.chapters.nodes.find((s) => s.id === active.id)?.isBookmarked ?? false)
  const activeBookmarked = bookmarkOverrides.get(active.id) ?? serverBookmarked

  const toggleBookmark = useMutation({
    mutationFn: (vars: { id: number; isBookmarked: boolean }) =>
      request<UpdateChapterMutation>(UPDATE_CHAPTER_MUTATION, vars),
    onMutate: (vars) => {
      setBookmarkOverrides((prev) => new Map(prev).set(vars.id, vars.isBookmarked))
    },
    onError: (_err, vars) => {
      setBookmarkOverrides((prev) => {
        const next = new Map(prev)
        next.delete(vars.id)
        return next
      })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['reader-chapter', id] })
      void qc.invalidateQueries({ queryKey: ['manga', manga] })
      void qc.invalidateQueries({ queryKey: ['library'] })
      void qc.invalidateQueries({ queryKey: ['bookmarks'] })
    },
  })

  const { mutate: mutateBookmark, isPending: bookmarkPending } = toggleBookmark
  const flipBookmark = useCallback(() => {
    if (!Number.isFinite(active.id) || bookmarkPending) return
    mutateBookmark({ id: active.id, isBookmarked: !activeBookmarked })
  }, [active.id, activeBookmarked, bookmarkPending, mutateBookmark])

  useReadingProgress(manga, active.id, active.index, active.count, !endless, incognito || !chapter)

  const onComplete = useCallback(
    async (chapterId: number, count: number): Promise<void> => {
      if (incognito) return
      await request(SAVE_PROGRESS_MUTATION, { id: chapterId, lastPageRead: count - 1, isRead: true })
      void qc.invalidateQueries({ queryKey: ['manga', manga] })
      void qc.invalidateQueries({ queryKey: ['library'] })
      void qc.invalidateQueries({ queryKey: ['history'] })
      syncTrackProgress(manga, qc)
    },
    [qc, manga, incognito],
  )

  // Where the endless view opens. Read off the chapter rather than `index`:
  // useChapterPages applies the saved page in an effect, and that runs after
  // the child's, so the view would already have restored to page one. The
  // local anchor only refines a position the server agrees with.
  const savedPage =
    chapter && chapter.lastPageRead > 0 && chapter.lastPageRead < pages.length
      ? chapter.lastPageRead
      : 0
  const anchor = useMemo(() => {
    const stored = readAnchor(manga, id)
    return stored && stored.page === savedPage ? stored : null
  }, [manga, id, savedPage])
  const onAnchor = useCallback(
    (chapterId: number, page: number, ratio: number) => {
      if (incognito) return
      saveAnchor(manga, chapterId, page, ratio)
    },
    [manga, incognito],
  )

  // --- Navigation ----------------------------------------------------------

  // Pop back to the existing MangaDetail entry when opened from it so pressing
  // Back on MangaDetail returns to Library/Browse instead of re-entering the
  // reader; replace the route when opened directly (e.g. deep link).
  const exitReader = useCallback(() => {
    if ((location.state as { fromManga?: boolean } | null)?.fromManga) navigate(-1)
    else navigate(`/manga/${mangaId}`, { replace: true })
  }, [location.state, mangaId, navigate])

  const { prevChapter, nextChapter, goChapter, nextPage, prevPage } = useChapterNav({
    mangaId,
    // The footer's chapter buttons move from the chapter being read.
    id: active.id,
    chapter,
    pageCount: pages.length,
    setIndex,
  })

  // --- Full screen ---------------------------------------------------------

  const [fullScreen, setFullScreen] = useFullScreen()

  // Full screen the reader turned on is the reader's to turn off when it
  // closes, however it closes (back button, mouse back, a link). Full screen
  // the user chose elsewhere with F11 is left alone.
  const enteredHere = useRef(false)
  const fullScreenNow = useRef(fullScreen)
  fullScreenNow.current = fullScreen
  const toggleFullScreen = (): void => {
    enteredHere.current = !fullScreen
    setFullScreen(!fullScreen)
  }
  useEffect(
    () => () => {
      if (enteredHere.current && fullScreenNow.current) void platform.setFullScreen(false)
    },
    [],
  )

  // In full screen the bars give the page the whole screen and come back when
  // the pointer nears their edge (or focus moves into them, for the keyboard).
  const [revealed, setRevealed] = useState<'top' | 'bottom' | null>(null)
  const reveal = (e: React.MouseEvent<HTMLDivElement>): void => {
    if (!fullScreen) return
    const box = e.currentTarget.getBoundingClientRect()
    const y = e.clientY - box.top
    const edge = y < 100 ? 'top' : y > box.height - 85 ? 'bottom' : null
    setRevealed((current) => (current === edge ? current : edge))
  }
  const bar = (edge: 'top' | 'bottom'): string =>
    fullScreen
      ? `absolute inset-x-0 ${edge === 'top' ? 'top-0' : 'bottom-0'} z-30 transition-opacity duration-200 focus-within:pointer-events-auto focus-within:opacity-100 ${
          revealed === edge ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`
      : edge === 'top'
        ? 'relative shrink-0'
        : 'shrink-0'

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      // With a form control focused, the arrows belong to it: turning the page
      // while the user adjusts a setting would be two wrong things at once.
      const target = e.target as HTMLElement | null
      if (target && ['SELECT', 'INPUT', 'TEXTAREA'].includes(target.tagName)) return

      // Zoom with Ctrl/Cmd + +/-/0 (suppressing Chromium's window zoom) or bare
      // +/-/0 for one-handed reading.
      const zoomAction = zoomActionForKey(e)
      if (zoomAction) {
        e.preventDefault()
        const next = zoomAction === 'reset' ? 1 : stepZoom(zoomNow.current, zoomAction)
        zoomNow.current = next
        setZoom(next)
        return
      }

      // Escape steps out one level at a time: full screen first, then the reader.
      if (e.key === 'Escape') {
        if (fullScreen) setFullScreen(false)
        else exitReader()
        return
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'b' || e.key === 'B')) {
        e.preventDefault()
        flipBookmark()
        return
      }

      // The endless view has no page cursor to move: turning "pages" there
      // would walk the route's chapter to its end and jump to the next one.
      // Space is left to scroll the view natively.
      if (view.mode === 'endless') return

      const rtl = view.mode === 'paged-rtl'
      switch (e.key) {
        case 'ArrowRight':
          if (rtl) prevPage()
          else nextPage()
          break
        case 'ArrowLeft':
          if (rtl) nextPage()
          else prevPage()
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
          e.preventDefault()
          nextPage()
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view.mode, nextPage, prevPage, exitReader, setZoom, fullScreen, setFullScreen, flipBookmark])

  // --- Render --------------------------------------------------------------

  if (isLoading) {
    return <div className="grid h-full place-items-center text-[13px] text-txt3">{t('reader.loading')}</div>
  }
  if (error) {
    return (
      <div className="grid h-full place-items-center px-8 text-center text-[13px] text-danger">
        {error.message}
      </div>
    )
  }
  if (pages.length === 0) {
    return <div className="grid h-full place-items-center text-[13px] text-txt3">{t('reader.noPages')}</div>
  }

  const siblings = chapter?.manga.chapters.nodes ?? []
  const activeName =
    active.id === id ? chapter?.name : siblings.find((s) => s.id === active.id)?.name

  const changeMode = (mode: ReadingMode): void => {
    override({ mode })
    // Leaving the endless view several chapters on: the other views show one
    // chapter, and it should be the one being read, not the one opened.
    if (endless && mode !== 'endless' && active.id !== id) {
      goChapter({ id: active.id })
    }
  }

  return (
    <div
      className="relative flex h-full flex-col bg-black"
      onMouseMove={reveal}
      onMouseLeave={() => setRevealed(null)}
    >
      <header className={`${bar('top')} flex items-center gap-2 bg-black/85 px-3 py-1.5 backdrop-blur`}>
        <IconButton label={t('reader.exit')} onClick={exitReader}>
          <BackIcon />
        </IconButton>

        <IconButton
          label={fullScreen ? t('reader.exitFullscreen') : t('reader.enterFullscreen')}
          onClick={toggleFullScreen}
        >
          {fullScreen ? <ExitFullscreenIcon /> : <FullscreenIcon />}
        </IconButton>

        <IconButton
          label={activeBookmarked ? t('reader.unbookmark') : t('reader.bookmark')}
          onClick={flipBookmark}
          disabled={bookmarkPending}
          className={activeBookmarked ? 'text-accent' : ''}
        >
          <BookmarkIcon filled={activeBookmarked} />
        </IconButton>

        {incognito ? (
          <span
            role="img"
            title={incognitoState.global ? t('incognito.activeHint') : t('incognito.sourceActiveHint')}
            aria-label={t('incognito.active')}
            className="inline-grid h-6 w-6 shrink-0 place-items-center rounded-full bg-txt text-bg"
          >
            <IncognitoIcon className="h-4 w-4" />
          </span>
        ) : null}

        <span className="min-w-0 flex-1 truncate text-xs text-txt2" title={activeName}>
          {activeName}
        </span>

        <select
          value={view.mode}
          onChange={(e) => changeMode(e.target.value as ReadingMode)}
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

        <span className="tnum w-20 shrink-0 text-end text-xs text-txt2">
          {active.index + 1} / {active.count}
        </span>

        {/* Where I am in the chapter, without taking a row of its own. */}
        <div
          className="absolute inset-x-0 bottom-0 h-px bg-accent transition-[width]"
          style={{ width: `${((active.index + 1) / Math.max(1, active.count)) * 100}%` }}
          aria-hidden="true"
        />
      </header>

      <div className="min-h-0 flex-1">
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
        ) : endless ? (
          // Keyed by the route's chapter: a jump from the footer starts a new
          // run of chapters instead of splicing into the current one.
          <EndlessView
            key={id}
            first={{
              id,
              name: chapter?.name ?? '',
              sourceOrder: siblings.find((s) => s.id === id)?.sourceOrder ?? 0,
              pages,
            }}
            siblings={siblings}
            restoredIndex={savedPage}
            restoredAnchor={anchor}
            fit={view.fit}
            maxWidth={view.maxWidth}
            zoom={view.zoom}
            onZoom={setZoom}
            onPosition={onPosition}
            onComplete={onComplete}
            onAnchor={onAnchor}
          />
        ) : (
          <ContinuousView
            pages={pages}
            index={index}
            fit={view.fit}
            maxWidth={view.maxWidth}
            zoom={view.zoom}
            onZoom={setZoom}
            onIndexChange={setIndex}
          />
        )}
      </div>

      <footer className={`${bar('bottom')} flex items-center justify-between bg-black/85 px-4 py-1.5 text-xs backdrop-blur`}>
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
      </footer>
    </div>
  )
}
