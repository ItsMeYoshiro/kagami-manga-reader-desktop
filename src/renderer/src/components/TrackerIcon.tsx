import { useState } from 'react'
import { assetUrl } from '@/lib/gql/client'

/**
 * Tracker emblem served by the local Suwayomi instance, with a quiet monogram
 * fallback if the server does not ship an icon for a newer tracker yet.
 */
export function TrackerIcon({
  icon,
  name,
  className = 'h-8 w-8 rounded-lg text-xs',
}: {
  icon: string | null | undefined
  name: string
  className?: string
}): React.ReactNode {
  const [failed, setFailed] = useState(false)
  const initials = name.slice(0, 2).toUpperCase()

  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden bg-raised2 font-medium text-txt2 ${className}`}
      aria-hidden="true"
    >
      {icon && !failed ? (
        <img
          src={assetUrl(icon)}
          alt=""
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        initials
      )}
    </span>
  )
}
