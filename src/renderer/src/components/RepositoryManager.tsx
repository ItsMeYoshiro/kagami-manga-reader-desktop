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
import { useT } from '@/lib/i18n'
import { errorMessage } from '@/lib/format'

export function RepositoryManager(): React.ReactNode {
  const t = useT()
  const repository = useRepository()
  const qc = useQueryClient()
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')

  const refresh = async (): Promise<void> => {
    await qc.invalidateQueries({ queryKey: ['extension-stores'] })
    await qc.invalidateQueries({ queryKey: ['extensions'] })
    await qc.invalidateQueries({ queryKey: ['sources'] })
  }

  const add = useMutation({
    mutationFn: async (raw: string) => {
      const indexUrl = normalizeRepositoryUrl(raw)
      if (repository.stores.some((s) => {
        try { return normalizeRepositoryUrl(s.indexUrl) === indexUrl }
        catch { return s.indexUrl === indexUrl }
      })) {
        throw new Error(t('ext.repositories.duplicate'))
      }
      const result = await request<{ addExtensionStore: { extensionStore: { indexUrl: string } } | null }>(
        ADD_EXTENSION_STORE_MUTATION,
        { indexUrl },
      )
      if (!result.addExtensionStore?.extensionStore) throw new Error(t('ext.repositories.rejected'))
      await request(FETCH_EXTENSIONS_MUTATION)
    },
    onSuccess: () => {
      setUrl('')
      void refresh()
    },
  })

  const remove = useMutation({
    mutationFn: async (indexUrl: string) => {
      if (normalizeRepositoryUrl(indexUrl) === normalizeRepositoryUrl(REPOSITORY.indexUrl)) {
        throw new Error(t('ext.repositories.default'))
      }
      await request(REMOVE_EXTENSION_STORE_MUTATION, { indexUrl })
      await request(FETCH_EXTENSIONS_MUTATION)
    },
    onSuccess: () => void refresh(),
  })

  return (
    <section className="shrink-0 border-b border-line/60 bg-surface px-6 py-3">
      <h2 className="mb-1 text-sm font-semibold text-txt">{t('ext.repositories.title')}</h2>
      <p className="mb-2 text-xs text-txt3">{t('ext.repositories.help')}</p>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          setError('')
          try {
            normalizeRepositoryUrl(url)
            add.mutate(url)
          } catch (cause) {
            setError(errorMessage(cause))
          }
        }}
      >
        <input
          aria-label={t('ext.repositories.url')}
          className="min-w-0 flex-1 rounded-lg border border-line bg-raised px-3 py-2 text-xs"
          dir="ltr"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://github.com/owner/repo/raw/repo/index.pb"
        />
        <button
          type="submit"
          disabled={add.isPending || !url.trim()}
          className="rounded-lg bg-accent px-4 text-xs font-semibold text-accent-ink disabled:opacity-50"
        >
          {add.isPending ? t('ext.repositories.adding') : t('ext.repositories.add')}
        </button>
      </form>
      {error || add.error || remove.error ? (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error || errorMessage(add.error ?? remove.error)}
        </p>
      ) : null}
      <ul className="mt-2 flex flex-wrap gap-2">
        {repository.stores.map((store) => (
          <li key={store.indexUrl} className="flex max-w-full items-center gap-2 rounded-lg bg-raised px-2 py-1 text-[11px]">
            <span title={store.indexUrl} className="max-w-80 truncate text-txt2" dir="auto">{store.name}</span>
            {store.indexUrl === REPOSITORY.indexUrl ||
             store.indexUrl === normalizeRepositoryUrl(REPOSITORY.indexUrl) ? (
              <span className="text-txt3">{t('ext.repositories.default')}</span>
            ) : (
              <button
                type="button"
                disabled={remove.isPending}
                title={store.indexUrl}
                className="text-danger underline disabled:opacity-50"
                onClick={() => {
                  if (window.confirm(t('ext.repositories.confirmRemove', { name: store.name }))) {
                    remove.mutate(store.indexUrl)
                  }
                }}
              >
                {t('ext.repositories.remove')}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
