import { useEffect, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { SAVE_PROGRESS_MUTATION } from '@/lib/gql/operations/reader'
import { syncTrackProgress } from '@/lib/trackers/sync'
import type { SaveProgressMutation } from '@/lib/gql/generated/graphql'

/** How long to wait before writing, so we do not save on every page turn. */
const DEBOUNCE_MS = 800

type Progress = { id: number; lastPageRead: number; isRead: boolean | null }

/**
 * Persists reading position for the open chapter.
 *
 * Lives apart from the Reader component because it is the one piece there that
 * has nothing to do with drawing pages, and it carries two rules that are easy
 * to break by accident:
 *
 *  - **it never un-reads a chapter.** `isRead` is `false` for the server means
 *    "not read", but `null` means "leave it alone". Sending `false` here would
 *    clear the read flag on a finished chapter just because the user opened it
 *    to glance at something.
 *  - **it flushes on unmount.** Leaving the reader inside the debounce window
 *    would otherwise throw away the last few pages of progress.
 */
export function useReadingProgress(
  mangaId: number,
  chapterId: number,
  index: number,
  pageCount: number,
  /**
   * Whether reaching the last page counts as finishing the chapter. The
   * endless view says no: a long last page reaches the centre line well before
   * it has been read, so it reports completion itself, by scrolling past.
   */
  markLastPageRead = true,
  /** When true (incognito mode), skips all progress writes and tracker syncs. */
  paused = false,
): void {
  const qc = useQueryClient()

  const save = useMutation({
    mutationFn: (vars: Progress) => request<SaveProgressMutation>(SAVE_PROGRESS_MUTATION, vars),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ['manga', mangaId] })
      void qc.invalidateQueries({ queryKey: ['library'] })
      void qc.invalidateQueries({ queryKey: ['history'] })
      if (vars.isRead) syncTrackProgress(mangaId, qc)
    },
  })

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<Progress | null>(null)
  const mangaRef = useRef(mangaId)
  mangaRef.current = mangaId
  const qcRef = useRef(qc)
  qcRef.current = qc
  const pausedRef = useRef(paused)
  pausedRef.current = paused
  const { mutate: persist } = save

  useEffect(() => {
    if (paused) {
      if (timer.current) clearTimeout(timer.current)
      pending.current = null
      return
    }
    if (pageCount === 0 || !Number.isFinite(chapterId)) return
    // The endless view moves to another chapter without unmounting: write the
    // previous chapter's position now, or the debounce below would replace it.
    if (pending.current && pending.current.id !== chapterId) persist(pending.current)
    pending.current = {
      id: chapterId,
      lastPageRead: index,
      isRead: markLastPageRead && index >= pageCount - 1 ? true : null,
    }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (!pausedRef.current && pending.current) persist(pending.current)
    }, DEBOUNCE_MS)

    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [index, pageCount, chapterId, markLastPageRead, paused, persist])

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
      const p = pending.current
      if (!pausedRef.current && p) {
        void request(SAVE_PROGRESS_MUTATION, p)
          .then(() => {
            void qcRef.current.invalidateQueries({ queryKey: ['history'] })
            if (p.isRead) syncTrackProgress(mangaRef.current, qcRef.current)
          })
          .catch(() => {
            /* leaving the reader: there is no UI left to report a write failure */
          })
      }
    }
  }, [])
}
