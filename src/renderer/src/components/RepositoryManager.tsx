import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { useRepository, REPOSITORY } from '@/lib/extensions/RepositoryProvider'
import { normalizeRepositoryUrl } from '@/lib/extensions/repositoryUrl'
import {
  ADD_EXTENSION_STORE_MUTATION,
  FETCH_EXTENSIONS_MUTATION,
  REMOVE_EXTENSION_STORE_MUTATION,
} from '@/lib/gql/operations/extensions'
import type {
  AddExtensionStoreMutation,
  FetchExtensionsMutation,
  RemoveExtensionStoreMutation,
} from '@/lib/gql/generated/graphql'
import { Button, SearchField } from '@/components/ui'
import { useT } from '@/lib/i18n'
import { errorMessage } from '@/lib/format'

/**
 * Both spellings of one index count as the same repository: the server keeps
 * Keiyoushi as a github.com/.../raw/... link while a pasted URL is normalised
 * to raw.githubusercontent.com. A stored URL that is not an index link at all
 * can only equal itself.
 */
function sameIndex(a: string, b: string): boolean {
  if (a === b) return true
  try {
    return normalizeRepositoryUrl(a) === normalizeRepositoryUrl(b)
  } catch {
    return false
  }
}

/**
 * Extra repositories, for the user who has a reason to want one. Keiyoushi
 * stays registered and cannot be removed from here: without it the app has
 * practically no sources, and RepositoryProvider would only add it back.
 */
export function RepositoryManager(): React.ReactNode {
  const t = useT()
  const repository = useRepository()
  const qc = useQueryClient()
  const [url, setUrl] = useState('')
  const [invalid, setInvalid] = useState(false)

  const refresh = (): void => {
    void qc.invalidateQueries({ queryKey: ['extension-stores'] })
    void qc.invalidateQueries({ queryKey: ['extensions'] })
    void qc.invalidateQueries({ queryKey: ['sources'] })
  }

  const add = useMutation({
    mutationFn: async (indexUrl: string) => {
      if (repository.stores.some((s) => sameIndex(s.indexUrl, indexUrl))) {
        throw new Error(t('ext.repositories.duplicate'))
      }
      const result = await request<AddExtensionStoreMutation>(ADD_EXTENSION_STORE_MUTATION, {
        indexUrl,
      })
      if (!result.addExtensionStore?.extensionStore) throw new Error(t('ext.repositories.rejected'))
      await request<FetchExtensionsMutation>(FETCH_EXTENSIONS_MUTATION)
    },
    onSuccess: () => setUrl(''),
    onSettled: refresh,
  })

  const remove = useMutation({
    mutationFn: async (indexUrl: string) => {
      await request<RemoveExtensionStoreMutation>(REMOVE_EXTENSION_STORE_MUTATION, { indexUrl })
      await request<FetchExtensionsMutation>(FETCH_EXTENSIONS_MUTATION)
    },
    onSettled: refresh,
  })

  const submit = (): void => {
    add.reset()
    let indexUrl: string
    try {
      indexUrl = normalizeRepositoryUrl(url)
    } catch {
      setInvalid(true)
      return
    }
    setInvalid(false)
    add.mutate(indexUrl)
  }

  const failure = invalid
    ? t('ext.repositories.invalid')
    : add.error || remove.error
      ? errorMessage(add.error ?? remove.error)
      : null

  return (
    <div className="space-y-3 pt-2 pb-1">
      <p className="text-xs leading-relaxed text-txt3">{t('ext.repositories.help')}</p>

      <ul className="flex flex-wrap gap-2">
        {repository.stores.map((store) => (
          <li
            key={store.indexUrl}
            className="flex max-w-full items-center gap-2 rounded-full bg-raised2 py-1 ps-3 pe-1.5 text-xs"
          >
            <span title={store.indexUrl} className="max-w-80 truncate text-txt" dir="auto">
              {store.name}
            </span>
            {sameIndex(store.indexUrl, REPOSITORY.indexUrl) ? (
              <span className="pe-1.5 text-txt3">{t('ext.repositories.default')}</span>
            ) : (
              <Button
                small
                tone="danger"
                disabled={remove.isPending}
                title={store.indexUrl}
                onClick={() => {
                  if (window.confirm(t('ext.repositories.confirmRemove', { name: store.name }))) {
                    remove.mutate(store.indexUrl)
                  }
                }}
              >
                {t('ext.repositories.remove')}
              </Button>
            )}
          </li>
        ))}
      </ul>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <SearchField
          aria-label={t('ext.repositories.url')}
          className="flex-1"
          dir="ltr"
          inputMode="url"
          spellCheck={false}
          value={url}
          onChange={(e) => {
            setUrl(e.target.value)
            setInvalid(false)
          }}
          placeholder="https://…/index.pb"
        />
        <Button type="submit" tone="neutral" disabled={add.isPending || !url.trim()}>
          {add.isPending ? t('ext.repositories.adding') : t('ext.repositories.add')}
        </Button>
      </form>

      {failure ? (
        <p role="alert" className="text-xs text-danger">
          {failure}
        </p>
      ) : null}
    </div>
  )
}
