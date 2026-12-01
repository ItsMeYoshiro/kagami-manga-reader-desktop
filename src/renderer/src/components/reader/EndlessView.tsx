import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { assetUrl, request } from '@/lib/gql/client'
import { FETCH_CHAPTER_PAGES_MUTATION } from '@/lib/gql/operations/reader'
import type { FetchChapterPagesMutation } from '@/lib/gql/generated/graphql'
import { clampZoom, ZOOM_STEP, type FitMode, type MaxWidth } from '@/lib/reader/settings'
import { useT } from '@/lib/i18n'
import type { ReadingAnchor } from '@/lib/reader/anchor'
import type { PerformanceProfile } from '@/lib/reader/performance'
import { budgetedRange, anchorAt, anchorOffset, makeLayout, pageDimensions, rowAt, visibleRange, type Dimensions, type Layout, type VirtualRow } from '@/lib/reader/virtualLayout'

type Sibling = { id: number; name: string; sourceOrder: number }
type Segment = Sibling & { pages: string[] }
type Row = VirtualRow & { chapterId: number; name: string; index: number; count: number; src?: string }
export type ReadingPosition = { id: number; index: number; count: number }
const pageKey = (chapter: number, index: number) => `p:${chapter}:${index}`

const Page = memo(function Page({ row, onMeasure }: { row: Row; onMeasure: (key: string, dimensions: Dimensions) => void }): React.ReactNode {
  const t = useT()
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  return failed ? <button type="button" className="rounded-full border border-line bg-raised px-4 py-2 text-xs text-txt2"
    onClick={() => { setFailed(false); setAttempt(n => n + 1) }}>{t('reader.image.retry', { n: row.index + 1 })}</button>
    : <img key={attempt} src={row.src} alt={t('reader.page', { n: row.index + 1 })} loading="eager" decoding="async" draggable={false}
      className="block max-w-none select-none object-contain" style={{ width: row.width, height: row.height }}
      onLoad={e => onMeasure(row.key, { width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })}
      onError={() => setFailed(true)} />
})

/** A single scroll surface. Only rows close to the viewport exist in the DOM;
 * unloaded rows keep their geometry in a compact prefix-offset table. */
export function EndlessView({
  first, siblings, restoredIndex, restoredAnchor, fit, maxWidth, zoom, autoScrollSpeed,
  onZoom, onPosition, onComplete, onAnchor, jump, profile,
}: {
  first: Segment
  siblings: Sibling[]
  restoredIndex: number
  restoredAnchor: ReadingAnchor | null
  fit: FitMode
  maxWidth: MaxWidth
  zoom: number
  autoScrollSpeed: number
  profile: PerformanceProfile
  jump: { chapterId: number; page: number; nonce: number } | null
  onZoom: (zoom: number) => void
  onPosition: (position: ReadingPosition) => void
  onComplete: (chapterId: number, pageCount: number) => Promise<void>
  onAnchor: (chapterId: number, page: number, ratio: number) => void
}): React.ReactNode {
  const t = useT()
  const rootRef = useRef<HTMLDivElement>(null)
  const [segments, setSegments] = useState<Segment[]>(() => [first])
  const [dimensions, setDimensions] = useState<Map<string, Dimensions>>(() => new Map())
  const [viewport, setViewport] = useState<Dimensions>({ width: 900, height: 700 })
  const [top, setTop] = useState(0)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState('')
  const mounted = useRef(false)
  const loadingRef = useRef(false)
  const initialized = useRef(false)
  const previousLayout = useRef<Layout<Row> | null>(null)
  const previousViewport = useRef(viewport)
  const zoomAnchor = useRef<{ key: string; ratio: number; y: number } | null>(null)
  const frame = useRef(0)
  const measurementFrame = useRef(0)
  const pendingMeasurements = useRef(new Map<string, Dimensions>())
  const lastJump = useRef<number | null>(null)
  const completed = useRef(new Set<number>())
  const seenLast = useRef(new Set<number>())
  const lastSaved = useRef(0)
  const latest = useRef<{ chapterId: number; page: number; ratio: number } | null>(null)

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; cancelAnimationFrame(measurementFrame.current); measurementFrame.current = 0; pendingMeasurements.current.clear() } }, [])

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const measure = () => {
      const next = { width: Math.max(1, root.clientWidth), height: Math.max(1, root.clientHeight) }
      setViewport(old => old.width === next.width && old.height === next.height ? old : next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  const layout = useMemo(() => {
    const rows: Row[] = []
    segments.forEach((chapter, ci) => {
      if (ci) rows.push({ key: `h:${chapter.id}`, chapterId: chapter.id, name: chapter.name, index: -1, count: chapter.pages.length, width: viewport.width, height: 112 })
      chapter.pages.forEach((src, index) => {
        const key = pageKey(chapter.id, index)
        rows.push({ key, chapterId: chapter.id, name: chapter.name, index, count: chapter.pages.length, src, ...pageDimensions(dimensions.get(key), viewport, fit, maxWidth, zoom) })
      })
    })
    return makeLayout(rows)
  }, [segments, dimensions, viewport, fit, maxWidth, zoom])

  const measurePage = useCallback((key: string, value: Dimensions) => {
    if (!value.width || !value.height) return
    pendingMeasurements.current.set(key, value)
    if (measurementFrame.current) return
    measurementFrame.current = requestAnimationFrame(() => {
      measurementFrame.current = 0
      const batch = pendingMeasurements.current
      pendingMeasurements.current = new Map()
      setDimensions(old => {
        let next: Map<string, Dimensions> | undefined
        for (const [id, measured] of batch) {
          const known = old.get(id)
          if (known?.width === measured.width && known.height === measured.height) continue
          if (!next) next = new Map(old)
          next.set(id, measured)
        }
        return next ?? old
      })
    })
  }, [])

  // Preserve the visible fraction of the same row through image decoding,
  // viewport resize, zoom and new chapter append. Native anchoring is disabled.
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const old = previousLayout.current
    if (!initialized.current) {
      const i = Math.max(0, Math.min(first.pages.length - 1, restoredAnchor?.page ?? restoredIndex))
      const key = pageKey(first.id, i)
      const ratio = restoredAnchor?.page === i ? restoredAnchor.ratio : 0
      const offset = anchorOffset(layout, { key, ratio })
      if (offset !== null) root.scrollTop = Math.max(0, offset - (restoredAnchor ? viewport.height / 2 : 0))
      initialized.current = true
      onPosition({ id: first.id, index: i, count: first.pages.length })
      latest.current = { chapterId: first.id, page: i, ratio }
    } else if (old) {
      const pointer = zoomAnchor.current
      const anchor = pointer ?? anchorAt(old, root.scrollTop + previousViewport.current.height / 2)
      const offset = anchor && anchorOffset(layout, anchor)
      if (typeof offset === 'number') root.scrollTop = Math.max(0, offset - (pointer?.y ?? viewport.height / 2))
      zoomAnchor.current = null
    }
    previousLayout.current = layout
    previousViewport.current = viewport
    setTop(root.scrollTop)
  }, [layout, viewport, first.id, first.pages.length, restoredIndex, restoredAnchor, onPosition])

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root || !jump || lastJump.current === jump.nonce) return
    const offset = anchorOffset(layout, { key: pageKey(jump.chapterId, jump.page), ratio: 0 })
    if (offset === null) return
    lastJump.current = jump.nonce
    root.scrollTop = offset
    setTop(root.scrollTop)
  }, [jump, layout])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      if (!e.deltaY) return
      const next = clampZoom(zoom * (e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP))
      if (next === zoom) return
      const y = e.clientY - root.getBoundingClientRect().top
      const anchor = anchorAt(layout, root.scrollTop + y)
      if (anchor) zoomAnchor.current = { ...anchor, y }
      onZoom(next)
    }
    root.addEventListener('wheel', wheel, { passive: false })
    return () => root.removeEventListener('wheel', wheel)
  }, [layout, zoom, onZoom])

  useEffect(() => {
    if (!autoScrollSpeed) return
    const root = rootRef.current
    if (!root) return
    let handle = 0, previous = 0, fractional = 0
    const tick = (time: number) => {
      if (previous && !document.hidden) {
        fractional += autoScrollSpeed * Math.min((time - previous) / 1000, 0.1)
        const step = Math.floor(fractional)
        if (step) { root.scrollTop += step; fractional -= step }
      }
      previous = time
      handle = requestAnimationFrame(tick)
    }
    handle = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(handle)
  }, [autoScrollSpeed])

  const ordered = useMemo(() => [...siblings].sort((a, b) => a.sourceOrder - b.sourceOrder), [siblings])
  const last = segments[segments.length - 1]
  const lastPosition = ordered.findIndex(s => s.id === last.id)
  const next = lastPosition >= 0 ? ordered[lastPosition + 1] : undefined
  const append = useCallback(async () => {
    if (!next || loadingRef.current) return
    loadingRef.current = true
    setLoading(true); setFailed('')
    try {
      const result = await request<FetchChapterPagesMutation>(FETCH_CHAPTER_PAGES_MUTATION, { chapterId: next.id })
      const pages = (result.fetchChapterPages?.pages ?? []).map(p => assetUrl(p) ?? p)
      if (!pages.length) throw new Error(t('reader.endless.emptyChapter'))
      if (mounted.current) setSegments(current => current.some(s => s.id === next.id) ? current : [...current, { ...next, pages }])
    } catch (cause) {
      if (mounted.current) setFailed(cause instanceof Error ? cause.message : String(cause))
    } finally {
      loadingRef.current = false
      if (mounted.current) setLoading(false)
    }
  }, [next?.id, next?.name, next?.sourceOrder, t])

  useEffect(() => {
    if (next && !failed && !loading && top + viewport.height + profile.chapterAhead >= layout.total) void append()
  }, [next?.id, failed, loading, top, viewport.height, layout.total, append, profile])

  const checkpoint = useCallback((force = false) => {
    const root = rootRef.current
    if (!root || !initialized.current) return
    const y = root.scrollTop + root.clientHeight / 2
    let i = rowAt(layout, y)
    if (i < 0) return
    if (!layout.rows[i].src) i = Math.min(i + 1, layout.rows.length - 1)
    const row = layout.rows[i]
    if (!row.src) return
    const ratio = Math.max(0, Math.min(1, (y - layout.offsets[i]) / row.height))
    latest.current = { chapterId: row.chapterId, page: row.index, ratio }
    onPosition({ id: row.chapterId, index: row.index, count: row.count })
    if (force || Date.now() - lastSaved.current >= 250) {
      onAnchor(row.chapterId, row.index, ratio)
      lastSaved.current = Date.now()
    }
    // Only complete a chapter if its final image was actually loaded and
    // visible. Restoring past earlier pages must not mark unseen chapters.
    const bottom = root.scrollTop + root.clientHeight
    const [start, end] = visibleRange(layout, root.scrollTop, root.clientHeight, 0)
    for (let j = start; j < end; j++) {
      const candidate = layout.rows[j]
      if (candidate.src && candidate.index === candidate.count - 1 && dimensions.has(candidate.key) &&
          layout.offsets[j] < bottom && layout.offsets[j + 1] > root.scrollTop) seenLast.current.add(candidate.chapterId)
    }
    for (const chapterId of seenLast.current) {
      if (completed.current.has(chapterId)) continue
      const segment = segments.find(s => s.id === chapterId)
      if (!segment) continue
      const endIndex = layout.byKey.get(pageKey(chapterId, segment.pages.length - 1))
      if (endIndex === undefined || layout.offsets[endIndex + 1] > bottom + 2) continue
      completed.current.add(chapterId)
      void onComplete(chapterId, segment.pages.length).catch(() => completed.current.delete(chapterId))
    }
  }, [layout, dimensions, segments, onPosition, onAnchor, onComplete])

  // Capture the true scroll offset synchronously on window close, even if the
  // last animation frame has not run yet. Local storage survives backend exit.
  const checkpointRef = useRef(checkpoint)
  useLayoutEffect(() => { checkpointRef.current = checkpoint }, [checkpoint])
  useEffect(() => {
    const flush = () => checkpointRef.current(true)
    const hidden = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('pagehide', flush)
    window.addEventListener('beforeunload', flush)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
      const anchor = latest.current
      if (anchor) onAnchor(anchor.chapterId, anchor.page, anchor.ratio)
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('beforeunload', flush)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [onAnchor])

  const onScroll = () => {
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      if (rootRef.current) setTop(rootRef.current.scrollTop)
      checkpointRef.current()
    })
  }
  useEffect(() => { checkpointRef.current() }, [layout])

  const [start, end] = budgetedRange(layout, top, viewport.height, profile, row => {
    if (!row.src) return 0
    const known = dimensions.get(row.key)
    return known ? known.width * known.height : 3_000_000
  })
  const visible = layout.rows.slice(start, end)
  const width = Math.max(viewport.width, ...visible.map(row => row.width))

  return <div ref={rootRef} onScroll={onScroll} tabIndex={0} dir="ltr" style={{ overflowAnchor: 'none' }}
    className="h-full w-full overflow-auto outline-none" role="region" aria-label={t('reader.endless.region')}>
    <div className="relative" style={{ height: layout.total, width }}>
      {visible.map((row, offset) => <div key={row.key} className="absolute inset-x-0 flex items-center justify-center"
        style={{ top: layout.offsets[start + offset], height: row.height }}>
        {row.src ? <Page row={row} onMeasure={measurePage} /> : <div className="flex h-full w-full flex-col items-center justify-center border-y border-accent/50 bg-[#18131f] px-5 text-center" role="separator">
          <p className="mb-2 text-[11px] tracking-widest text-accent">{t('reader.endless.next')}</p>
          <h2 className="line-clamp-2 text-lg font-semibold text-white" dir="auto">{row.name}</h2>
        </div>}
      </div>)}
    </div>
    <div className="min-h-12 py-3 text-center text-xs text-txt3" dir="auto">
      {failed ? <div role="alert" className="space-y-2"><p>{t('reader.endless.failed', { error: failed })}</p><button className="rounded-full border border-line px-4 py-2" onClick={() => void append()}>{t('reader.endless.retry')}</button></div>
        : loading ? t('reader.endless.loading') : !next ? t('reader.endless.finished') : null}
    </div>
  </div>
}
