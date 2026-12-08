import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { useCategories } from '@/lib/queries'
import {
  reorderTargetPosition,
  validateCategoryName,
  type CategoryNameIssue,
} from '@/lib/library/shelves'
import {
  CREATE_CATEGORY_MUTATION,
  DELETE_CATEGORY_MUTATION,
  UPDATE_CATEGORY_MUTATION,
  UPDATE_CATEGORY_ORDER_MUTATION,
} from '@/lib/gql/operations/categories'
import type {
  CategoriesQuery,
  CreateCategoryMutation,
  DeleteCategoryMutation,
  UpdateCategoryMutation,
  UpdateCategoryOrderMutation,
} from '@/lib/gql/generated/graphql'
import { Button, IconButton, SearchField } from '@/components/ui'
import { ArrowDownIcon, ArrowUpIcon, TrashIcon } from '@/components/ui/Icons'
import { errorMessage } from '@/lib/format'
import { useLanguage } from '@/lib/i18n'

/**
 * Rename and reorder user categories in a modal of its own, keeping the
 * library bar uncluttered when the user is just browsing their shelves.
 */
export function CategoryManagerDialog({
  open,
  onClose,
  counts,
}: {
  open: boolean
  onClose: () => void
  counts: ReadonlyMap<number, number>
}): React.ReactNode {
  const { t, tp } = useLanguage()
  const qc = useQueryClient()
  const categories = useCategories().data ?? []
  const dialog = useRef<HTMLDialogElement>(null)
  const confirmDialog = useRef<HTMLDialogElement>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [draft, setDraft] = useState('')
  const [newName, setNewName] = useState('')
  const [nameIssue, setNameIssue] = useState<CategoryNameIssue | null>(null)
  const [pendingDelete, setPendingDelete] = useState<{
    id: number
    name: string
    count: number
  } | null>(null)

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  useEffect(() => {
    const d = confirmDialog.current
    if (!d) return
    if (pendingDelete && !d.open) d.showModal()
    if (!pendingDelete && d.open) d.close()
  }, [pendingDelete])

  const resetEdit = (): void => {
    setEditingId(null)
    setDraft('')
    setNameIssue(null)
  }

  const refresh = (): void => {
    void qc.invalidateQueries({ queryKey: ['categories'] })
    void qc.invalidateQueries({ queryKey: ['library'] })
    void qc.invalidateQueries({ queryKey: ['manga'] })
  }

  const create = useMutation({
    mutationFn: (name: string) =>
      request<CreateCategoryMutation>(CREATE_CATEGORY_MUTATION, { name }),
    onSuccess: () => {
      setNewName('')
      setNameIssue(null)
      refresh()
    },
  })

  const rename = useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) =>
      request<UpdateCategoryMutation>(UPDATE_CATEGORY_MUTATION, { id, name }),
    onSuccess: () => {
      resetEdit()
      refresh()
    },
  })

  const reorder = useMutation({
    mutationFn: ({ id, position }: { id: number; position: number }) =>
      request<UpdateCategoryOrderMutation>(UPDATE_CATEGORY_ORDER_MUTATION, { id, position }),
    onSuccess: refresh,
  })

  const remove = useMutation({
    mutationFn: (id: number) => request<DeleteCategoryMutation>(DELETE_CATEGORY_MUTATION, { id }),
    onSuccess: () => {
      setPendingDelete(null)
      resetEdit()
      refresh()
    },
  })

  const busy = create.isPending || rename.isPending || reorder.isPending || remove.isPending

  const startEdit = (id: number, currentName: string): void => {
    create.reset()
    rename.reset()
    setEditingId(id)
    setDraft(currentName)
    setNameIssue(null)
  }

  const builtInName =
    qc.getQueryData<CategoriesQuery>(['categories'])?.categories.nodes.find((c) => c.default)
      ?.name ?? 'Default'

  const reserved = builtInName === 'Default' ? ['Default'] : ['Default', builtInName]

  const submitCreate = (): void => {
    const trimmed = newName.trim()
    if (!trimmed) return
    const issue = validateCategoryName(categories, trimmed, undefined, reserved)
    if (issue) {
      setEditingId(null)
      setNameIssue(issue)
      return
    }
    setNameIssue(null)
    create.mutate(trimmed)
  }

  const submitRename = (id: number, currentName: string): void => {
    const trimmed = draft.trim()
    if (!trimmed || trimmed === currentName) {
      resetEdit()
      return
    }
    const issue = validateCategoryName(categories, trimmed, id, reserved)
    if (issue) {
      setNameIssue(issue)
      return
    }
    setNameIssue(null)
    rename.mutate({ id, name: trimmed })
  }

  const move = (index: number, direction: -1 | 1): void => {
    const cat = categories[index]
    const position = reorderTargetPosition(categories, index, direction)
    if (!cat || position === null) return
    reorder.mutate({ id: cat.id, position })
  }

  const serverError = create.error ?? rename.error ?? reorder.error ?? remove.error

  return (
    <>
      <dialog
        ref={dialog}
        onClose={() => {
          resetEdit()
          setNewName('')
          setPendingDelete(null)
          create.reset()
          remove.reset()
          onClose()
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget && !busy) onClose()
        }}
        className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-panel bg-raised p-0 text-txt shadow-2xl shadow-black/60 ring-1 ring-line backdrop:bg-black/60"
      >
      <div className="space-y-4 p-5 text-[13px]">
        <div>
          <h2 className="font-display text-lg">{t('categories.manageTitle')}</h2>
          <p className="mt-1 text-xs leading-relaxed text-txt3">{t('categories.manageHint')}</p>
        </div>

        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            submitCreate()
          }}
        >
          <SearchField
            aria-label={t('categories.newName')}
            placeholder={t('categories.newName')}
            maxLength={50}
            value={newName}
            disabled={busy}
            onChange={(e) => {
              setNewName(e.target.value)
              setNameIssue(null)
              if (create.error) create.reset()
            }}
            className={`min-w-0 flex-1 py-1.5 text-xs ${
              nameIssue && editingId === null ? 'ring-danger/70 focus:ring-danger/70' : ''
            }`}
          />
          <Button type="submit" tone="primary" small disabled={busy || !newName.trim()}>
            {t('categories.new')}
          </Button>
        </form>

        <ul className="max-h-[55vh] space-y-1.5 overflow-y-auto">
          {categories.map((c, index) => {
            const editing = editingId === c.id
            const count = counts.get(c.id) ?? 0

            return (
              <li
                key={c.id}
                className="flex items-center gap-2 rounded-card bg-bg/60 px-3 py-2"
              >
                {editing ? (
                  <form
                    className="flex min-w-0 flex-1 items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      submitRename(c.id, c.name)
                    }}
                  >
                    <SearchField
                      autoFocus
                      aria-label={t('categories.newName')}
                      maxLength={50}
                      value={draft}
                      disabled={busy}
                      onChange={(e) => {
                        setDraft(e.target.value)
                        setNameIssue(null)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation()
                          e.preventDefault()
                          resetEdit()
                        }
                      }}
                      className={`min-w-0 flex-1 py-1.5 text-xs ${
                        nameIssue ? 'ring-danger/70 focus:ring-danger/70' : ''
                      }`}
                    />
                    <Button type="submit" tone="primary" small disabled={busy || !draft.trim()}>
                      {t('categories.save')}
                    </Button>
                    <Button type="button" tone="ghost" small disabled={busy} onClick={resetEdit}>
                      {t('categories.cancel')}
                    </Button>
                  </form>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] text-txt" title={c.name}>
                        {c.name}
                      </p>
                      <p className="tnum text-[11px] text-txt3">{tp('library.count', count)}</p>
                    </div>

                    <Button
                      tone="ghost"
                      small
                      disabled={busy}
                      onClick={() => startEdit(c.id, c.name)}
                    >
                      {t('categories.rename')}
                    </Button>

                    <IconButton
                      label={t('categories.moveUp')}
                      disabled={busy || index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUpIcon />
                    </IconButton>

                    <IconButton
                      label={t('categories.moveDown')}
                      disabled={busy || index === categories.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDownIcon />
                    </IconButton>

                    <IconButton
                      label={t('categories.delete')}
                      disabled={busy}
                      onClick={() => {
                        remove.reset()
                        setPendingDelete({ id: c.id, name: c.name, count })
                      }}
                    >
                      <TrashIcon className="h-4 w-4 text-txt3 transition hover:text-danger" />
                    </IconButton>
                  </>
                )}
              </li>
            )
          })}
        </ul>

        {nameIssue || serverError ? (
          <p
            role="alert"
            className="rounded-card bg-danger/10 px-3 py-2 text-xs leading-relaxed text-danger ring-1 ring-inset ring-danger/20"
          >
            {nameIssue === 'reserved'
              ? t('categories.reserved', { name: builtInName })
              : nameIssue === 'duplicate'
                ? t('categories.duplicate')
                : errorMessage(serverError)}
          </p>
        ) : null}

        <div className="flex justify-end">
          <Button disabled={busy} onClick={onClose}>
            {t('filters.close')}
          </Button>
        </div>
      </div>
    </dialog>

    <dialog
      ref={confirmDialog}
      onClose={() => setPendingDelete(null)}
      onClick={(e) => {
        if (e.target === e.currentTarget && !remove.isPending) setPendingDelete(null)
      }}
      className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-panel bg-raised p-0 text-txt shadow-2xl shadow-black/70 ring-1 ring-line backdrop:bg-black/60"
    >
      {pendingDelete ? (
        <div className="space-y-4 p-5 text-[13px]">
          <div>
            <h3 className="font-display text-base">
              {t('categories.deleteConfirmTitle', { name: pendingDelete.name })}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-txt3">
              {pendingDelete.count > 0
                ? tp('categories.deleteConfirmBody', pendingDelete.count)
                : t('categories.deleteConfirmEmpty')}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              tone="ghost"
              disabled={remove.isPending}
              onClick={() => setPendingDelete(null)}
            >
              {t('categories.cancel')}
            </Button>
            <Button
              tone="danger"
              disabled={remove.isPending}
              onClick={() => remove.mutate(pendingDelete.id)}
            >
              {t('categories.delete')}
            </Button>
          </div>
        </div>
      ) : null}
    </dialog>
    </>
  )
}
