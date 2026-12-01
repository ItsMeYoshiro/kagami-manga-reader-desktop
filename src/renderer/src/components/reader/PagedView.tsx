import { useEffect, useRef, useState } from 'react'
import { type FitMode, type MaxWidth, type ReadingMode } from '@/lib/reader/settings'
import { pageImageProps } from '@/lib/reader/pageImage'
import { useZoomOnWheel } from '@/lib/reader/useZoomOnWheel'
import { useT } from '@/lib/i18n'

const WRAP_CLASS: Record<FitMode, string> = {
  width: 'min-h-full',
  height: 'flex h-full w-full items-center-safe justify-center-safe',
  original: 'min-h-full',
}

/**
 * One page at a time. The click zones follow the reading direction: in RTL
 * (manga) clicking on the left advances, the opposite of LTR.
 */
export function PagedView({
  pages,
  index,
  mode,
  fit,
  maxWidth,
  zoom,
  onZoom,
  onPrev,
  onNext,
}: {
  pages: string[]
  index: number
  mode: ReadingMode
  fit: FitMode
  maxWidth: MaxWidth
  zoom: number
  onZoom: (zoom: number) => void
  onPrev: () => void
  onNext: () => void
}): React.ReactNode {
  const t = useT()
  const rtl = mode === 'paged-rtl'
  const scrollRef = useRef<HTMLDivElement>(null)
  useZoomOnWheel(scrollRef, zoom, onZoom)

  // A page turn should start at the top, or the next page opens mid-way down.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [index])

  const src = pages[index]
  const [failure, setFailure] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  if (!src) return null

  return (
    <div
      ref={scrollRef}
      dir="ltr"
      // The height fit needs no scrolling by definition -- until zoom takes
      // the page past the viewport, and then hiding the overflow would put the
      // zoomed-in part out of reach.
      className={`relative h-full w-full ${fit === 'height' && zoom === 1 ? 'overflow-hidden' : 'overflow-auto'}`}
    >
      <div className={WRAP_CLASS[fit]}>
        <img
          key={`${src}:${attempt}`}
          onError={() => setFailure(src)}
          onLoad={() => setFailure((current) => current === src ? null : current)}
          src={src}
          alt={t('reader.page', { n: index + 1 })}
          {...pageImageProps(fit, maxWidth, zoom)}
          draggable={false}
        />
      </div>

      {failure === src ? <div role="alert" className="absolute inset-0 z-10 grid place-items-center bg-black/80">
        <button className="rounded-full border border-line bg-raised px-4 py-2 text-sm text-txt" onClick={() => { setFailure(null); setAttempt((n) => n + 1) }}>{t('reader.image.retry', { n: index + 1 })}</button>
      </div> : null}

      {/* Overlaid click zones: half the screen for each direction. */}
      <button
        onClick={rtl ? onNext : onPrev}
        aria-label={rtl ? t('reader.nextPage') : t('reader.prevPage')}
        className="absolute inset-y-0 left-0 w-1/2 cursor-w-resize focus:outline-none"
      />
      <button
        onClick={rtl ? onPrev : onNext}
        aria-label={rtl ? t('reader.prevPage') : t('reader.nextPage')}
        className="absolute inset-y-0 right-0 w-1/2 cursor-e-resize focus:outline-none"
      />
    </div>
  )
}
