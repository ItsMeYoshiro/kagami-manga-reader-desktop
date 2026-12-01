import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { CATEGORIES_QUERY, CHANGE_MANGA_CATEGORY_MUTATION } from '@/lib/gql/operations/categories'
import { useT } from '@/lib/i18n'

import { visibleCategories, type CategoryResponse } from '@/lib/categories'

export function MangaCategories({ mangaId, assigned }: { mangaId: number; assigned: number[] }): React.ReactNode {
  const t = useT()
  const qc = useQueryClient()
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => request<CategoryResponse>(CATEGORIES_QUERY),
  })
  const change = useMutation({
    mutationFn: ({ id, checked }: { id: number; checked: boolean }) =>
      request(CHANGE_MANGA_CATEGORY_MUTATION, { id: mangaId, add: checked ? [id] : [], remove: checked ? [] : [id] }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['manga', mangaId] })
      void qc.invalidateQueries({ queryKey: ['library'] })
      void qc.invalidateQueries({ queryKey: ['categories'] })
    },
  })

  const options = visibleCategories(categories.data?.categories.nodes ?? [])
  if (!options.length) return null
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-txt2">
      <span>{t('categories.title')}:</span>
      {options.map((category) => (
        <label key={category.id} className="flex cursor-pointer items-center gap-1 rounded-full border border-line px-2 py-1">
          <input type="checkbox" checked={assigned.includes(category.id)} disabled={change.isPending} onChange={(event) => change.mutate({ id: category.id, checked: event.target.checked })} />
          {category.name}
        </label>
      ))}
      {change.error ? <span role="alert" className="text-danger">{String(change.error)}</span> : null}
    </div>
  )
}
