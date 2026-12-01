import { useCallback, useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import { useQuery } from '@tanstack/react-query'
import { assetUrl, request } from '@/lib/gql/client'
import { FETCH_CHAPTER_PAGES_MUTATION, READER_CHAPTER_QUERY } from '@/lib/gql/operations/reader'
import type { FetchChapterPagesMutation, ReaderChapterQuery } from '@/lib/gql/generated/graphql'

export type ReaderChapter = ReaderChapterQuery['chapter']
export interface ChapterPages {
  chapter: ReaderChapter | undefined
  pages: string[]
  index: number
  setIndex: Dispatch<SetStateAction<number>>
  isLoading: boolean
  error: Error | null
  retry: () => void
}

/** Key both requests by chapter: a late response from another chapter must never
 * populate this reader. FetchChapterPages is a read-like GraphQL mutation. */
export function useChapterPages(id: number, localPage?: number): ChapterPages {
  const enabled = Number.isSafeInteger(id) && id > 0
  const chapterQuery = useQuery({
    queryKey: ['reader-chapter', id],
    queryFn: () => request<ReaderChapterQuery>(READER_CHAPTER_QUERY, { chapterId: id }),
    enabled,
    staleTime: 0,
    refetchOnReconnect: false,
  })
  const pagesQuery = useQuery({
    queryKey: ['reader-pages', id],
    queryFn: () => request<FetchChapterPagesMutation>(FETCH_CHAPTER_PAGES_MUTATION, { chapterId: id }),
    enabled,
    staleTime: 0,
    refetchOnReconnect: false,
    retry: false,
  })
  const chapter = chapterQuery.data?.chapter
  const pages = useMemo(
    () => (pagesQuery.data?.fetchChapterPages?.pages ?? []).map((url) => assetUrl(url) ?? url),
    [pagesQuery.data],
  )
  const [cursor, setCursor] = useState<{ id: number; index: number } | null>(null)
  const saved = localPage ?? pagesQuery.data?.fetchChapterPages?.chapter?.lastPageRead ?? chapter?.lastPageRead ?? 0
  const clamp = (value: number): number => Math.min(Math.max(0, pages.length - 1), Math.max(0, value))
  const index = clamp(cursor?.id === id ? cursor.index : saved)
  const setIndex: Dispatch<SetStateAction<number>> = useCallback((next) => {
    setCursor((old) => {
      const previous = old?.id === id ? old.index : index
      const value = typeof next === 'function' ? next(previous) : next
      return { id, index: Math.min(Math.max(0, pages.length - 1), Math.max(0, value)) }
    })
  }, [id, index, pages.length])
  return {
    chapter, pages, index, setIndex,
    // Wait for fresh metadata and page URLs before mounting/restoring the view.
    isLoading: enabled && (pagesQuery.isFetching || chapterQuery.isFetching) && (!pagesQuery.data || !chapterQuery.data || cursor === null),
    error: enabled ? pagesQuery.error ?? chapterQuery.error : new Error('Invalid chapter ID'),
    retry: () => { if (enabled) { void pagesQuery.refetch(); void chapterQuery.refetch() } },
  }
}
