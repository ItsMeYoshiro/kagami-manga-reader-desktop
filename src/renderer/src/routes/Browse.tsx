import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'
import { request } from '@/lib/gql/client'
import { useSources } from '@/lib/queries'
import { limitSearch } from '@/lib/concurrency'
import { compareText, languageName } from '@/lib/intl'
import { useLanguage } from '@/lib/i18n'
import { SourceRow, PER_SOURCE } from '@/components/SourceRow'
import { CoverCard } from '@/components/MangaGrid'
import { groupSourceHits } from '@/lib/sources/unified'
import { Button, EmptyState, FilterChip, ScreenTitle, SearchField, Select, TopBar } from '@/components/ui'
import type { MangaCard } from '@/components/MangaGrid'
import type { SearchSourceMutation } from '@/lib/gql/generated/graphql'
import {
  SEARCH_SOURCE_MUTATION,
  POPULAR_SOURCE_MUTATION,
} from '@/lib/gql/operations/sources'

/** Which source language the user last browsed. Not the UI language. */
const SOURCE_LANGUAGE_KEY = 'kagami.browse.lang'

function storedSourceLanguage(): string {
  try {
    return localStorage.getItem(SOURCE_LANGUAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

/**
 * Global search: one term, every installed source in the chosen language.
 *
 * Each source becomes a row with its first results and a "see more" that opens
 * that source's full catalog. Hunting for a title without knowing beforehand
 * which source carries it was the main friction of the previous screen.
 */
export function Browse(): React.ReactNode {
  // Search and language live in the URL: stepping into a "see more" and coming
  // back must not throw away what the user searched for.
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { t, tp, language } = useLanguage()
  const query = params.get('q') ?? ''
  const languageParam = params.get('lang') ?? ''
  // One card per title, with every source that has it, instead of one row
  // per source. Kept in the URL with the rest, for the same reason.
  const together = params.get('view') === 'together'
  const [term, setTerm] = useState(query)

  useEffect(() => {
    setTerm(query)
  }, [query])

  const wanted = languageParam || storedSourceLanguage()

  const sources = useSources()

  // The local source (id 0) is not browsable like the remote ones; leave it out.
  const remote = useMemo(
    () => (sources.data?.sources.nodes ?? []).filter((s) => s.id !== '0'),
    [sources.data],
  )

  const languages = useMemo(() => {
    const counts = new Map<string, number>()
    for (const s of remote) counts.set(s.lang, (counts.get(s.lang) ?? 0) + 1)
    return [...counts.entries()]
      .map(([code, n]) => ({ code, n, name: languageName(code) }))
      // Most sources first: those are the languages where global search pays off.
      .sort((a, b) => b.n - a.n || compareText(a.name, b.name))
    // `language` matters: both the names and their order come from it.
  }, [remote, language])

  const known = languages.some((l) => l.code === wanted)
  const activeLanguage = (known ? wanted : '') || languages[0]?.code || ''

  const go = (patch: { lang?: string; q?: string; together?: boolean }): void => {
    const next: Record<string, string> = { lang: patch.lang ?? activeLanguage }
    const q = patch.q ?? query
    if (q) next.q = q
    if (patch.together ?? together) next.view = 'together'
    setParams(next, { replace: true })
  }
  const changeLanguage = (code: string): void => go({ lang: code })

  useEffect(() => {
    if (!activeLanguage) return
    try {
      localStorage.setItem(SOURCE_LANGUAGE_KEY, activeLanguage)
    } catch {
      /* preference not persisted; no reason to break navigation */
    }
  }, [activeLanguage])

  const sourcesInLanguage = useMemo(
    () => remote.filter((s) => s.lang === activeLanguage),
    [remote, activeLanguage],
  )

  // One query per source: a source that fails does not take the others down,
  // and each row appears as soon as its own answer arrives.
  const results = useQueries({
    queries: sourcesInLanguage.map((s) => ({
      queryKey: ['global-search', s.id, query],
      enabled: !!activeLanguage,
      queryFn: () =>
        limitSearch(() =>
          query
            ? request<SearchSourceMutation>(SEARCH_SOURCE_MUTATION, {
                source: s.id,
                query,
                page: 1,
              })
            : request<SearchSourceMutation>(POPULAR_SOURCE_MUTATION, {
                source: s.id,
                page: 1,
              }),
        ),
      retry: false,
    })),
  })

  const searching = results.some((r) => r.isFetching)
  const withResults = results.filter((r) => (r.data?.fetchSourceManga?.mangas.length ?? 0) > 0)

  // Only titles that read the same once accents, punctuation and Arabic
  // letter variants are set aside are grouped; anything else stays apart,
  // because two editions under one card would be worse than two cards.
  const groups = together
    ? groupSourceHits(
        sourcesInLanguage.flatMap((source, i) =>
          (results[i]?.data?.fetchSourceManga?.mangas ?? []).slice(0, PER_SOURCE).map((manga) => ({
            sourceId: source.id,
            sourceName: source.displayName,
            manga: manga as MangaCard,
          })),
        ),
      )
    : []

  return (
    <div className="flex h-full flex-col">
      <TopBar>
        <ScreenTitle>{t('browse.title')}</ScreenTitle>

        <Select
          value={activeLanguage}
          onChange={(e) => changeLanguage(e.target.value)}
          className="max-w-56"
        >
          {languages.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name} ({l.n})
            </option>
          ))}
        </Select>

        <form
          className="flex flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            go({ q: term.trim() })
          }}
        >
          <SearchField
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder={t('browse.placeholder')}
            className="flex-1"
          />
          <Button tone="primary" type="submit" disabled={sourcesInLanguage.length === 0}>
            {t('browse.search')}
          </Button>
        </form>

        <div className="flex shrink-0 gap-1">
          <FilterChip active={!together} onClick={() => go({ together: false })}>
            {t('browse.bySource')}
          </FilterChip>
          <FilterChip active={together} onClick={() => go({ together: true })}>
            {t('browse.together')}
          </FilterChip>
        </div>

        <span className="tnum shrink-0 text-xs text-txt3">
          {searching
            ? t('browse.progress', {
                done: results.filter((r) => !r.isFetching).length,
                total: sourcesInLanguage.length,
              })
            : t('browse.results', {
                withResults: withResults.length,
                total: sourcesInLanguage.length,
              })}
        </span>
      </TopBar>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {sources.isLoading ? (
          <p className="p-6 text-[13px] text-txt3">{t('browse.loadingSources')}</p>
        ) : remote.length === 0 ? (
          <EmptyState
            title={t('browse.noSources.title')}
            body={t('browse.noSources.body')}
            action={
              <Button tone="primary" onClick={() => navigate('/extensions')}>
                {t('browse.noSources.action')}
              </Button>
            }
          />
        ) : together ? (
          groups.length === 0 ? (
            searching ? null : (
              <EmptyState title={t('browse.together.empty')} body={t('browse.together.emptyBody')} />
            )
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-4 gap-y-6 p-6">
              {groups.map((group) => (
                <div key={group.key} className="min-w-0">
                  <CoverCard manga={group.hits[0].manga} />
                  <p className="mt-1 truncate text-[11px] text-txt3" title={group.hits[0].sourceName}>
                    {group.hits[0].sourceName}
                  </p>
                  {group.hits.length > 1 ? (
                    <details className="mt-0.5 text-[11px]">
                      <summary className="cursor-pointer text-accent select-none">
                        {tp('browse.together.more', group.hits.length - 1)}
                      </summary>
                      <ul className="mt-1 space-y-0.5">
                        {group.hits.slice(1).map((hit) => (
                          <li key={`${hit.sourceId}-${hit.manga.id}`}>
                            <button
                              onClick={() => navigate(`/manga/${hit.manga.id}`)}
                              className="block w-full truncate text-start text-txt2 hover:text-accent"
                              title={`${hit.sourceName} · ${hit.manga.title}`}
                            >
                              {hit.sourceName}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </div>
              ))}
            </div>
          )
        ) : (
          sourcesInLanguage.map((s, i) => {
            const r = results[i]
            return (
              <SourceRow
                key={s.id}
                name={s.displayName}
                iconUrl={s.iconUrl}
                sourceId={s.id}
                term={query}
                items={
                  (r?.data?.fetchSourceManga?.mangas ?? []).slice(0, PER_SOURCE) as MangaCard[]
                }
                loading={r?.isFetching ?? false}
                error={r?.error as Error | undefined}
              />
            )
          })
        )}
      </div>
    </div>
  )
}
