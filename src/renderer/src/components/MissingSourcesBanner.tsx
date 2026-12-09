import { useNavigate } from 'react-router-dom'
import { dismissMissingSources } from '@/lib/backup/missingSourcesStore'
import { useMissingSources } from '@/lib/backup/useMissingSources'
import { useLanguage } from '@/lib/i18n'

/**
 * Dismissible library notice listing sources referenced by imported titles
 * whose extensions are not yet installed. Clears automatically as soon as the
 * missing extensions are installed.
 */
export function MissingSourcesBanner(): React.ReactNode {
  const navigate = useNavigate()
  const { t, tp } = useLanguage()
  const { summary, dismissed } = useMissingSources()

  if (!summary || dismissed) return null
  if (summary.named.length === 0 && summary.unnamedSources === 0) return null

  const formattedNames = summary.named.map((s) =>
    s.titles > 0 ? `${s.name} (${s.titles})` : s.name,
  )
  if (summary.named.length > 0 && summary.unnamedSources > 0) {
    formattedNames.push(tp('library.missingSources.more', summary.unnamedSources))
  }

  return (
    <div
      role="status"
      className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 bg-warn/10 px-6 py-2.5 text-xs text-warn"
    >
      <p className="min-w-0 flex-1 leading-relaxed">
        {summary.named.length > 0
          ? t('library.missingSources.named', { names: formattedNames.join(', ') })
          : tp('library.missingSources.unnamed', summary.unnamedSources, {
              titles: summary.affectedTitles,
            })}
      </p>

      <div className="flex shrink-0 items-center gap-3">
        <button
          onClick={() => navigate('/extensions?tab=missing')}
          className="font-medium underline transition hover:opacity-80"
        >
          {t('browse.noSources.action')}
        </button>
        <button
          onClick={dismissMissingSources}
          className="rounded-full px-2.5 py-0.5 text-warn/80 transition hover:bg-warn/15 hover:text-warn"
        >
          {t('library.missingSources.dismiss')}
        </button>
      </div>
    </div>
  )
}
