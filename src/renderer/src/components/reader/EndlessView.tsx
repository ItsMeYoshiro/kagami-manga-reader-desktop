import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { assetUrl, request } from '@/lib/gql/client'
import { FETCH_CHAPTER_PAGES_MUTATION } from '@/lib/gql/operations/reader'
import type { FetchChapterPagesMutation } from '@/lib/gql/generated/graphql'
import { pageImageProps } from '@/lib/reader/pageImage'
import { useZoomOnWheel } from '@/lib/reader/useZoomOnWheel'
import type { FitMode, MaxWidth } from '@/lib/reader/settings'
import { useT } from '@/lib/i18n'
import type { ReadingAnchor } from '@/lib/reader/anchor'
import { useStableImageScroll } from '@/lib/reader/useStableImageScroll'

type Sibling = { id: number; name: string; sourceOrder: number }
type Segment = Sibling & { pages: string[] }
export type ReadingPosition = { id: number; index: number; count: number }

const ITEM_CLASS: Record<FitMode, string> = {
  width: 'w-full',
  height: 'flex h-full w-full items-center-safe justify-center-safe',
  original: 'w-full',
}

/**
 * Only mount an image close to the viewport. When scrolling past it, keep a
 * height-matched placeholder so the scroll offset never jumps backwards.
 * This caps decoded images without preventing the user from scrolling back.
 */
function EndlessPage({
  src, chapterId, index, count, fit, maxWidth, zoom, rootRef,
}: {
  src: string
  chapterId: number
  index: number
  count: number
  fit: FitMode
  maxWidth: MaxWidth
  zoom: number
  rootRef: RefObject<HTMLDivElement | null>
}): React.ReactNode {
  const t = useT()
  const containerRef = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  const [measuredHeight, setMeasuredHeight] = useState<number | null>(null)
  const [resolved, setResolved] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const container = containerRef.current
    if (!container || !rootRef.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        const height = container.getBoundingClientRect().height
        if (height > 0) setMeasuredHeight(height)
        setResolved(false)
      }
      setNear(entry.isIntersecting)
    }, { root: rootRef.current, rootMargin: '1600px 0px', threshold: 0 })
    observer.observe(container)
    return () => observer.disconnect()
  }, [rootRef])

  return (
    <div
      ref={containerRef}
      data-chapter={chapterId}
      data-index={index}
      data-count={count}
      className={ITEM_CLASS[fit]}
      style={!near || !resolved || failed
        ? measuredHeight ? { minHeight: measuredHeight } : { minHeight: '65vh' }
        : undefined}
    >
      {near ? failed ? (
        <button
          type="button"
          onClick={() => { setAttempt((n) => n + 1); setFailed(false); setResolved(false) }}
          className="m-auto rounded-full border border-line px-4 py-2 text-xs text-txt2"
        >
          {t('reader.image.retry', { n: index + 1 })}
        </button>
      ) : (
        <img
          key={attempt}
          src={src}
          alt={t('reader.page', { n: index + 1 })}
          loading="eager"
          decoding="async"
          onLoad={() => setResolved(true)}
          onError={() => { setFailed(true); setResolved(true) }}
          {...pageImageProps(fit, maxWidth, zoom)}
          draggable={false}
        />
      ) : null}
    </div>
  )
}

/**
 * Appends chapters as the reader nears the bottom, inside the SAME scroll
 * element. A chapter header is the only boundary; no page change or route
 * navigation breaks the scroll. Only the next chapter is fetched at a time.
 *
 * Progress is reported by (chapter ID, page), never by the route's initial ID.
 */
export function EndlessView({
  first, siblings, restoredIndex, restoredAnchor, fit, maxWidth, zoom, autoScrollSpeed,
  onZoom, onPosition, onComplete, onAnchor,
}: {
  first: Segment
  siblings: Sibling[]
  restoredIndex: number
  restoredAnchor: ReadingAnchor | null
  fit: FitMode
  maxWidth: MaxWidth
  zoom: number
  autoScrollSpeed: number
  onZoom: (zoom: number) => void
  onPosition: (position: ReadingPosition) => void
  onComplete: (chapterId: number, pageCount: number) => Promise<void>
  onAnchor: (chapterId: number, page: number, ratio: number) => void
}): React.ReactNode {
  const t = useT()
  const rootRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const loadingRef = useRef(false)
  const restoredRef = useRef(false)
  const completedRef = useRef(new Set<number>())
  const latestAnchorRef = useRef<{ chapterId: number; page: number; ratio: number } | null>(null)
  const lastSavedAtRef = useRef(0)
  const [segments, setSegments] = useState<Segment[]>(() => [first])
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState('')
  useStableImageScroll(rootRef, segments)
  useZoomOnWheel(rootRef, zoom, onZoom)

  useEffect(() => {
    if (!autoScrollSpeed) return
    const root = rootRef.current
    if (!root) return
    let handle = 0
    let previous = 0
    const tick = (time: number): void => {
      if (previous) root.scrollTop += autoScrollSpeed * Math.min((time - previous) / 1000, 0.1)
      previous = time
      handle = requestAnimationFrame(tick)
    }
    handle = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(handle)
  }, [autoScrollSpeed])

  useEffect(() => () => {
    const anchor = latestAnchorRef.current
    if (anchor) onAnchor(anchor.chapterId, anchor.page, anchor.ratio)
  }, [onAnchor])

  const last = segments[segments.length - 1]
  const ordered = [...siblings].sort((a, b) => a.sourceOrder - b.sourceOrder)
  const lastPosition = ordered.findIndex((s) => s.id === last.id)
  const next = lastPosition >= 0 ? ordered[lastPosition + 1] : undefined

  const append = useCallback(async () => {
    if (!next || loadingRef.current) return
    loadingRef.current = true
    setLoading(true)
    setFailed('')
    try {
      const result = await request<FetchChapterPagesMutation>(FETCH_CHAPTER_PAGES_MUTATION, {
        chapterId: next.id,
      })
      const pages = (result.fetchChapterPages?.pages ?? []).map((p) => assetUrl(p) ?? p)
      if (!pages.length) throw new Error(t('reader.endless.emptyChapter'))
      setSegments((current) => current.some((s) => s.id === next.id) ? current : [...current, { ...next, pages }])
    } catch (cause) {
      setFailed(cause instanceof Error ? cause.message : String(cause))
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }, [next?.id, next?.name, next?.sourceOrder, t])

  useEffect(() => {
    const root = rootRef.current
    const target = sentinelRef.current
    if (!root || !target || !next || failed) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void append()
    }, { root, rootMargin: '800px 0px', threshold: 0 })
    observer.observe(target)
    return () => observer.disconnect()
  }, [next?.id, segments.length, append, failed])

  // The visible page at the centre of the viewport is the current chapter's
  // cursor. This also updates the server's read flags via useReadingProgress.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const observer = new IntersectionObserver((entries) => {
      if (!restoredRef.current) return
      const visible = entries.filter((entry) => entry.isIntersecting)
      if (!visible.length) return
      const middle = root.getBoundingClientRect().top + root.clientHeight / 2
      visible.sort((a, b) =>
        Math.abs(a.boundingClientRect.top + a.boundingClientRect.height / 2 - middle) -
        Math.abs(b.boundingClientRect.top + b.boundingClientRect.height / 2 - middle))
      const element = visible[0].target as HTMLElement
      onPosition({
        id: Number(element.dataset.chapter),
        index: Number(element.dataset.index),
        count: Number(element.dataset.count),
      })
    }, { root, rootMargin: '-48% 0px -48% 0px', threshold: 0 })
    for (const page of root.querySelectorAll<HTMLElement>('[data-chapter][data-index]')) {
      observer.observe(page)
    }
    return () => observer.disconnect()
  }, [segments, onPosition])

  // Restore the exact location inside a long page when we have a local anchor;
  // the backend's chapter-page number is the cross-device fallback.
  useEffect(() => {
    // Restoration is an initialization step, not a reaction to progress
    // updates: re-running this while images load or the user scrolls would
    // jump back to a previously saved chapter/page.
    if (restoredRef.current) return
    const index = restoredAnchor && restoredAnchor.page < first.pages.length
      ? restoredAnchor.page : restoredIndex
    const ratio = restoredAnchor && restoredAnchor.page === index ? restoredAnchor.ratio : 0
    const page = rootRef.current?.querySelector<HTMLElement>(
      `[data-chapter="${first.id}"][data-index="${index}"]`,
    )
    const root = rootRef.current
    if (!root || !page) return
    const pageBox = page.getBoundingClientRect()
    const rootBox = root.getBoundingClientRect()
    root.scrollTop += pageBox.top - rootBox.top + ratio * pageBox.height - (restoredAnchor ? root.clientHeight / 2 : 0)
    restoredRef.current = true
    onPosition({ id: first.id, index, count: first.pages.length })
  }, [first.id, first.pages.length, restoredIndex, restoredAnchor?.page, restoredAnchor?.ratio])

  const onScroll = (): void => {
    if (!restoredRef.current) return
    const root = rootRef.current
    if (!root) return
    const middle = root.getBoundingClientRect().top + root.clientHeight / 2
    for (const page of root.querySelectorAll<HTMLElement>('[data-chapter][data-index]')) {
      const box = page.getBoundingClientRect()
      if (box.top > middle || box.bottom < middle) continue
      const chapterId = Number(page.dataset.chapter)
      const index = Number(page.dataset.index)
      const ratio = Math.max(0, Math.min(1, (middle - box.top) / Math.max(1, box.height)))
      onPosition({ id: chapterId, index, count: Number(page.dataset.count) })
      latestAnchorRef.current = { chapterId, page: index, ratio }
      if (Date.now() - lastSavedAtRef.current > 600) {
        onAnchor(chapterId, index, ratio)
        lastSavedAtRef.current = Date.now()
      }
      break
    }
    const bottom = root.getBoundingClientRect().bottom - 32
    const sections = root.querySelectorAll<HTMLElement>('[data-segment-chapter]')
    for (const section of sections) {
      const chapterId = Number(section.dataset.segmentChapter)
      if (section.getBoundingClientRect().bottom > bottom || completedRef.current.has(chapterId)) continue
      const segment = segments.find((s) => s.id === chapterId)
      if (!segment) continue
      completedRef.current.add(chapterId)
      void onComplete(chapterId, segment.pages.length).catch(() => {
        // Let a later scroll retry if the server briefly lost connectivity.
        completedRef.current.delete(chapterId)
      })
    }
  }

  return (
    <div ref={rootRef} onScroll={onScroll} className="h-full w-full overflow-auto" role="region" aria-label={t('reader.endless.region')}>
      {segments.map((chapter, segmentIndex) => (
        <section key={chapter.id} data-segment-chapter={chapter.id}>
          {segmentIndex > 0 ? (
            <div className="border-y border-accent/50 bg-[#18131f] px-5 py-8 text-center" role="separator">
              <p className="mb-2 text-[11px] tracking-widest text-accent">{t('reader.endless.next')}</p>
              <h2 className="text-lg font-semibold text-white" dir="auto">{chapter.name}</h2>
            </div>
          ) : null}
          {chapter.pages.map((src, index) => (
            <EndlessPage
              key={`${chapter.id}-${index}`}
              src={src}
              chapterId={chapter.id}
              index={index}
              count={chapter.pages.length}
              fit={fit}
              maxWidth={maxWidth}
              zoom={zoom}
              rootRef={rootRef}
            />
          ))}
        </section>
      ))}
      <div ref={sentinelRef} className="min-h-12 py-3 text-center text-xs text-txt3">
        {failed ? (
          <div role="alert" className="space-y-2">
            <p>{t('reader.endless.failed', { error: failed })}</p>
            <button className="rounded-full border border-line px-4 py-2" onClick={() => void append()}>{t('reader.endless.retry')}</button>
          </div>
        ) : loading ? t('reader.endless.loading') : !next ? t('reader.endless.finished') : null}
      </div>
    </div>
  )
}
