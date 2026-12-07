import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import {
  CREATE_CATEGORY_MUTATION,
  UPDATE_MANGA_CATEGORIES_MUTATION,
} from '@/lib/gql/operations/categories'
import type {
  CategoriesQuery,
  CreateCategoryMutation,
  UpdateMangaCategoriesMutation,
} from '@/lib/gql/generated/graphql'
import { useCategories } from '@/lib/queries'
import { validateCategoryName, type CategoryNameIssue } from '@/lib/library/shelves'
import { FilterChip, SearchField } from '@/components/ui'
import { errorMessage } from '@/lib/format'
import { useT } from '@/lib/i18n'

/**
 * Which shelves of the library this title sits on.
 *
 * Categories are made here, where the decision to file something is taken,
 * rather than on a settings page of their own: a new one is created already
 * holding the title that prompted it.
 */
export function MangaCategories({
  mangaId,
  assigned,
}: {
  mangaId: number
  assigned: number[]
}): React.ReactNode {
  const t = useT()
  const qc = useQueryClient()
  const categories = useCategories().data ?? []
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const [nameIssue, setNameIssue] = useState<CategoryNameIssue | null>(null)

  const refresh = (): void => {
    void qc.invalidateQueries({ queryKey: ['manga', mangaId] })
    void qc.invalidateQueries({ queryKey: ['library'] })
    // Counts per category decide which ones are shown (see useCategories).
    void qc.invalidateQueries({ queryKey: ['categories'] })
  }

  const toggle = useMutation({
    mutationFn: ({ id, on }: { id: number; on: boolean }) =>
      request<UpdateMangaCategoriesMutation>(UPDATE_MANGA_CATEGORIES_MUTATION, {
        id: mangaId,
        add: on ? [id] : [],
        remove: on ? [] : [id],
      }),
    onSettled: refresh,
  })

  const create = useMutation({
    mutationFn: async (newName: string) => {
      const created = await request<CreateCategoryMutation>(CREATE_CATEGORY_MUTATION, {
        name: newName,
      })
      const id = created.createCategory?.category.id
      if (id !== undefined) {
        await request<UpdateMangaCategoriesMutation>(UPDATE_MANGA_CATEGORIES_MUTATION, {
          id: mangaId,
          add: [id],
          remove: [],
        })
      }
    },
    onSuccess: () => {
      setName('')
      setNameIssue(null)
      setNaming(false)
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['categories'] })
      refresh()
    },
  })

  const builtInName =
    qc.getQueryData<CategoriesQuery>(['categories'])?.categories.nodes.find((c) => c.default)
      ?.name ?? 'Default'

  const submit = (): void => {
    const trimmed = name.trim()
    if (!trimmed) return
    const reserved = builtInName === 'Default' ? ['Default'] : ['Default', builtInName]
    // Suwayomi accepts duplicate names and rejects "Default" with a raw server
    // error; validate here so the user gets a clear message and can edit inline.
    const issue = validateCategoryName(categories, trimmed, undefined, reserved)
    if (issue) {
      setNameIssue(issue)
      return
    }
    setNameIssue(null)
    create.mutate(trimmed)
  }

  const serverError = toggle.error ?? create.error

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="me-1 text-xs text-txt3">{t('categories.title')}</span>
        {categories.map((c) => {
          const on = assigned.includes(c.id)
          return (
            <FilterChip
              key={c.id}
              active={on}
              disabled={toggle.isPending}
              onClick={() => toggle.mutate({ id: c.id, on: !on })}
            >
              {c.name}
            </FilterChip>
          )
        })}
        {naming ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}
          >
            <SearchField
              autoFocus
              aria-label={t('categories.newName')}
              placeholder={t('categories.newName')}
              className={`w-40 py-1.5 text-xs ${
                nameIssue ? 'ring-danger/70 focus:ring-danger/70' : ''
              }`}
              maxLength={50}
              value={name}
              disabled={create.isPending}
              onChange={(e) => {
                setName(e.target.value)
                setNameIssue(null)
                if (create.error) create.reset()
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  setNaming(false)
                  setName('')
                  setNameIssue(null)
                }
              }}
              onBlur={() => {
                if (!name.trim()) {
                  setNaming(false)
                  setNameIssue(null)
                }
              }}
            />
          </form>
        ) : (
          <button
            onClick={() => {
              create.reset()
              setNameIssue(null)
              setNaming(true)
            }}
            className="rounded-full px-3 py-1.5 text-xs text-txt3 transition hover:bg-raised2 hover:text-txt"
          >
            {t('categories.new')}
          </button>
        )}
      </div>
      {nameIssue || serverError ? (
        <p
          role="alert"
          className="mt-2.5 rounded-card bg-danger/10 px-3 py-2 text-xs leading-relaxed text-danger ring-1 ring-inset ring-danger/20"
        >
          {nameIssue === 'reserved'
            ? t('categories.reserved', { name: builtInName })
            : nameIssue === 'duplicate'
              ? t('categories.duplicate')
              : errorMessage(serverError)}
        </p>
      ) : null}
    </div>
  )
}
