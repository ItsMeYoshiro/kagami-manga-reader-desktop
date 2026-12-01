import { useCallback, useEffect, useRef, useState } from 'react'
import { assetUrl, request } from '@/lib/gql/client'
import { FETCH_CHAPTER_PAGES_MUTATION } from '@/lib/gql/operations/reader'
import type { FetchChapterPagesMutation } from '@/lib/gql/generated/graphql'
import { pageImageProps } from '@/lib/reader/pageImage'
import { useZoomOnWheel } from '@/lib/reader/useZoomOnWheel'
import type { FitMode, MaxWidth } from '@/lib/reader/settings'
import { useT } from '@/lib/i18n'

type Sibling = { id: number; name: string; sourceOrder: number }
type Segment = Sibling & { pages: string[] }
export type ReadingPosition = { id: number; index: number; count: number }

const ITEM_CLASS: Record<FitMode, string> = {
  width: 'w-full',
  height: 'flex h-full w-full items-center-safe justify-center-safe',
  original: 'w-full',
}

/** Reserve space until a lazy image knows its height, so unloaded pages do
 * not collapse to 0px and make the next 20 chapters appear near the viewport. */
function EndlessPage({
  src, chapterId, index, count, fit, maxWidth, zoom,
}: {
  src: string
  chapterId: number
  index: number
  count: number
  fit: FitMode
  maxWidth: MaxWidth
  zoom: number
}): React.ReactNode {
  const t = useT()
  const [resolved, setResolved] = useState(false)
  return (
    <div
      data-chapter={chapterId}
      data-index={index}
      data-count={count}
      className={ITEM_CLASS[fit]}
      style={!resolved && fit !== 'height' ? { minHeight: '65vh' } : undefined}
    >
      <img
        src={src}
        alt={t('reader.page', { n: index + 1 })}
        loading="lazy"
        decoding="async"
        onLoad={() => setResolved(true)}
        onError={() => setResolved(true)}
        {...pageImageProps(fit, maxWidth, zoom)}
        draggable={false}
      />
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
  first, siblings, restoredIndex, fit, maxWidth, zoom, onZoom, onPosition, onComplete,
}: {
  first: Segment
  siblings: Sibling[]
  restoredIndex: number
  fit: FitMode
  maxWidth: MaxWidth
  zoom: number
  onZoom: (zoom: number) => void
  onPosition: (position: ReadingPosition) => void
  onComplete: (chapterId: number, pageCount: number) => Promise<void>
}): React.ReactNode {
  const t = useT()
  const rootRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const loadingRef = useRef(false)
  const restoredRef = useRef(false)
  const completedRef = useRef(new Set<number>())
  const [segments, setSegments] = useState<Segment[]>(() => [first])
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState('')
  useZoomOnWheel(rootRef, zoom, onZoom)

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

  // Restore the stored chapter page without accidentally recording the pages
  // skipped by programmatic scrolling as read.
  useEffect(() => {
    const page = rootRef.current?.querySelector<HTMLElement>(
      `[data-chapter="${first.id}"][data-index="${restoredIndex}"]`,
    )
    page?.scrollIntoView({ block: 'start' })
    const timer = setTimeout(() => { restoredRef.current = true }, 350)
    return () => clearTimeout(timer)
  }, [first.id, restoredIndex])

  const onScroll = (): void => {
    if (!restoredRef.current) return
    const root = rootRef.current
    if (!root) return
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
    <div ref={rootRef} onScroll={onScroll} className="h-full w-full overflow-y-auto overflow-x-hidden" role="region" aria-label={t('reader.endless.region')}>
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
