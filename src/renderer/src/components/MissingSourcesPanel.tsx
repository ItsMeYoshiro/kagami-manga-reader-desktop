import { useNavigate } from 'react-router-dom'
import {
  matchExtensionsForSource,
  type MissingSourceGroup,
} from '@/lib/backup/missingSources'
import { dismissMissingSource } from '@/lib/backup/missingSourcesStore'
import {
  ExtensionRow,
  type Extension,
  type ExtensionAction,
  type Source,
} from '@/components/ExtensionRow'
import { Button, EmptyState } from '@/components/ui'
import { useLanguage } from '@/lib/i18n'

/**
 * Lists every uninstalled source referenced by library titles (typically after
 * restoring a Mihon/Suwayomi backup), which titles depend on it, and any
 * matching repository extensions ready to install.
 */
export function MissingSourcesPanel({
  groups,
  extensions,
  exactMatchById,
  sourcesByPackage,
  expandedPkg,
  busyPkg,
  onOpenCatalog,
  onOpenSource,
  onRun,
  onSearchAvailable,
}: {
  groups: MissingSourceGroup[]
  extensions: Extension[]
  exactMatchById: ReadonlyMap<string, Extension>
  sourcesByPackage: ReadonlyMap<string, Source[]>
  expandedPkg: string | null
  busyPkg: string | null
  onOpenCatalog: (pkgName: string) => void
  onOpenSource: (sourceId: string) => void
  onRun: (pkgName: string, action: ExtensionAction) => void
  onSearchAvailable: (term: string) => void
}): React.ReactNode {
  const navigate = useNavigate()
  const { t, tp } = useLanguage()

  if (groups.length === 0) {
    return <EmptyState title={t('ext.missing.allInstalled')} />
  }

  return (
    <div className="space-y-3 p-6">
      {groups.map((group) => {
        const exact = exactMatchById.get(group.id)
        const byName = matchExtensionsForSource(extensions, group.name).filter(
          (ext) => ext.pkgName !== exact?.pkgName,
        )
        const matches = [...(exact ? [exact] : []), ...byName].slice(0, 6)

        return (
          <section
            key={group.id}
            className="overflow-hidden rounded-panel bg-raised/70 ring-1 ring-line/60"
          >
            <div className="flex flex-wrap items-center gap-3 px-4 py-3">
              <h2 className="font-display text-[15px] text-txt">
                {group.name ?? t('ext.missing.unknownSource', { id: group.id })}
              </h2>
              <span className="tnum text-xs text-txt3">
                {tp('library.count', group.entries.length)}
              </span>

              <div className="flex-1" />

              {group.name ? (
                <Button
                  tone="ghost"
                  small
                  onClick={() => onSearchAvailable(group.name!)}
                >
                  {t('ext.missing.search')}
                </Button>
              ) : null}

              <Button tone="ghost" small onClick={() => dismissMissingSource(group.id)}>
                {t('library.missingSources.dismiss')}
              </Button>
            </div>

            {group.entries.length > 0 ? (
              <details className="border-t border-line/40 px-4 py-2.5 text-xs">
                <summary className="cursor-pointer text-txt2 select-none hover:text-txt">
                  {tp('ext.missing.entries', group.entries.length)}
                </summary>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {group.entries.map((entry) => (
                    <button
                      key={entry.id}
                      onClick={() => navigate(`/manga/${entry.id}`)}
                      className="max-w-full truncate rounded-full bg-raised2 px-2.5 py-1 text-[11px] text-txt2 transition hover:bg-line hover:text-accent"
                      title={entry.title}
                    >
                      {entry.title}
                    </button>
                  ))}
                </div>
              </details>
            ) : null}

            {matches.length > 0 ? (
              <ul className="border-t border-line/40">
                {matches.map((ext) => (
                  <ExtensionRow
                    key={ext.pkgName}
                    extension={ext}
                    sources={sourcesByPackage.get(ext.pkgName) ?? []}
                    expanded={expandedPkg === ext.pkgName}
                    busy={busyPkg === ext.pkgName}
                    onOpenCatalog={onOpenCatalog}
                    onOpenSource={onOpenSource}
                    onRun={onRun}
                  />
                ))}
              </ul>
            ) : (
              <p className="border-t border-line/40 px-4 py-2.5 text-xs leading-relaxed text-txt3">
                {group.name ? t('ext.missing.noMatch') : t('ext.missing.unnamedHint')}
              </p>
            )}
          </section>
        )
      })}
    </div>
  )
}
