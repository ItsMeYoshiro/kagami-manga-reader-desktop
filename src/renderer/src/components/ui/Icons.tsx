/**
 * Hand-drawn icons rather than a library: there are only a dozen, and one
 * consistent family (24px, 1.75 stroke, round caps) is worth more here than
 * several hundred symbols we will never use.
 */
type Props = { className?: string }

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

/** A volume with a bookmark — the object a library keeps. */
export function LibraryIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="24" height="24" aria-hidden="true">
      <rect x="4" y="3.4" width="16" height="17.2" rx="2.4" />
      <path d="M9.2 3.4v7.8l2.8-2 2.8 2V3.4" />
    </svg>
  )
}

/** A compass: browsing is going out to look, not filtering what you have. */
export function BrowseIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="24" height="24" aria-hidden="true">
      <circle cx="12" cy="12" r="8.6" />
      <path d="M15.4 8.6l-2.1 4.7 -4.7 2.1 2.1-4.7z" />
    </svg>
  )
}

export function SearchIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="24" height="24" aria-hidden="true">
      <circle cx="11" cy="11" r="6.8" />
      <path d="M16 16l4.2 4.2" />
    </svg>
  )
}

export function DownloadIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="24" height="24" aria-hidden="true">
      <path d="M12 3.5v11" />
      <path d="M7.8 10.3L12 14.5l4.2-4.2" />
      <path d="M4 16.5v2.2A1.8 1.8 0 005.8 20.5h12.4a1.8 1.8 0 001.8-1.8v-2.2" />
    </svg>
  )
}

/** A jigsaw piece: an extension slots into something that already exists. */
export function ExtensionIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="24" height="24" aria-hidden="true">
      <path d="M9.2 4.2a2.1 2.1 0 014.2 0V5.4h3.1a1.4 1.4 0 011.4 1.4v3.1h1.2a2.1 2.1 0 010 4.2h-1.2v3.1a1.4 1.4 0 01-1.4 1.4h-3.1v-1.2a2.1 2.1 0 00-4.2 0v1.2H6.1a1.4 1.4 0 01-1.4-1.4v-3.1H3.5a2.1 2.1 0 010-4.2h1.2V6.8a1.4 1.4 0 011.4-1.4h3.1z" />
    </svg>
  )
}

/** A bell: new chapters arriving in the library. */
export function UpdatesIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="24" height="24" aria-hidden="true">
      <path d="M18 9.2a6 6 0 10-12 0c0 5.4-2.2 7-2.2 7h16.4S18 14.6 18 9.2z" />
      <path d="M10 19.2a2.2 2.2 0 004 0" />
    </svg>
  )
}

/** A globe with meridians — the interface language. */
export function LanguageIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="22" height="22" aria-hidden="true">
      <circle cx="12" cy="12" r="8.6" />
      <path d="M3.6 12h16.8" />
      <path d="M12 3.4c2.2 2.3 3.4 5.4 3.4 8.6s-1.2 6.3-3.4 8.6c-2.2-2.3-3.4-5.4-3.4-8.6S9.8 5.7 12 3.4z" />
    </svg>
  )
}

/** Sliders rather than a cog: these are choices, not machinery. */
export function SettingsIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="22" height="22" aria-hidden="true">
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2.2" />
      <circle cx="9" cy="17" r="2.2" />
    </svg>
  )
}

/** Incognito hat and glasses — pauses reading history and progress. */
export function IncognitoIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="20" height="20" aria-hidden="true">
      <path d="M3 11.5h18" />
      <path d="M6.5 11.5l1.6-5.2a1.4 1.4 0 011.3-1h5.2a1.4 1.4 0 011.3 1l1.6 5.2" />
      <circle cx="8" cy="16.2" r="2.6" />
      <circle cx="16" cy="16.2" r="2.6" />
      <path d="M10.6 16.2h2.8" />
    </svg>
  )
}

export function FullscreenIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="20" height="20" aria-hidden="true">
      <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
    </svg>
  )
}

/** The same four corners, turned inwards. */
export function ExitFullscreenIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="20" height="20" aria-hidden="true">
      <path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />
    </svg>
  )
}

export function BackIcon({ className }: Props): React.ReactNode {
  // "Back" points towards where the reading started: left in a left-to-right
  // interface, right in a right-to-left one.
  return (
    <svg {...base} className={`rtl:-scale-x-100 ${className ?? ''}`} width="20" height="20" aria-hidden="true">
      <path d="M15 5l-7 7 7 7" />
    </svg>
  )
}


export function RefreshIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="18" height="18" aria-hidden="true">
      <path d="M20 12a8 8 0 11-2.6-5.9" />
      <path d="M20 4v4h-4" />
    </svg>
  )
}

export function HeartIcon({
  className,
  filled = false,
}: Props & { filled?: boolean }): React.ReactNode {
  return (
    <svg
      {...base}
      fill={filled ? 'currentColor' : 'none'}
      className={className}
      width="18"
      height="18"
      aria-hidden="true"
    >
      <path d="M17.74 13.54C18.96 12.34 20.2 10.91 20.2 9.03A4.51 4.51 0 0015.69 4.52C14.25 4.52 13.23 4.93 12 6.16C10.77 4.93 9.75 4.52 8.31 4.52A4.51 4.51 0 003.8 9.03C3.8 10.92 5.03 12.35 6.26 13.54L12 19.28z" />
    </svg>
  )
}

export function BookmarkIcon({
  className,
  filled = false,
}: Props & { filled?: boolean }): React.ReactNode {
  return (
    <svg
      {...base}
      fill={filled ? 'currentColor' : 'none'}
      className={className}
      width="18"
      height="18"
      aria-hidden="true"
    >
      <path d="M7 4h10a1 1 0 011 1v15l-6-3.6L6 20V5a1 1 0 011-1z" />
    </svg>
  )
}

export function CheckIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="18" height="18" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  )
}

/** Checkmark with a small subscript down-arrow, for marking a chapter and those below it. */
export function CheckDownIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="18" height="18" aria-hidden="true">
      <path d="M3.5 10.5l3.5 3.5L15 6" />
      <path d="M17.5 11.5v7.5m0 0l-2.5-2.5m2.5 2.5l2.5-2.5" />
    </svg>
  )
}

export function TrashIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="18" height="18" aria-hidden="true">
      <path d="M4 6.5h16" />
      <path d="M9.5 6.5V4.8A1.3 1.3 0 0110.8 3.5h2.4a1.3 1.3 0 011.3 1.3v1.7" />
      <path d="M6.2 6.5l.8 12.2A1.4 1.4 0 008.4 20h7.2a1.4 1.4 0 001.4-1.3l.8-12.2" />
    </svg>
  )
}

export function CloseIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="18" height="18" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

export function FilterIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="18" height="18" aria-hidden="true">
      <path d="M4 6.5h16M7 12h10M10 17.5h4" />
    </svg>
  )
}

export function ArrowUpIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="18" height="18" aria-hidden="true">
      <path d="M6 14l6-6 6 6" />
    </svg>
  )
}

export function ArrowDownIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="18" height="18" aria-hidden="true">
      <path d="M6 10l6 6 6-6" />
    </svg>
  )
}

export function AlertIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="16" height="16" aria-hidden="true">
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 8v4.5M12 16h.01" />
    </svg>
  )
}

export function HistoryIcon({ className }: Props): React.ReactNode {
  return (
    <svg {...base} className={className} width="22" height="22" aria-hidden="true">
      <path d="M4.5 12a7.5 7.5 0 111.9 5" />
      <path d="M4.5 7.5v4.5H9" />
      <path d="M12 8.2V12l2.6 1.6" />
    </svg>
  )
}
