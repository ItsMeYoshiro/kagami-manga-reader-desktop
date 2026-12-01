/** Resume the furthest unfinished chapter with saved progress, then the first unread. */
export function chapterToResume<T extends {
  sourceOrder: number
  isRead: boolean
  lastPageRead: number
}>(chapters: T[]): T | undefined {
  const ordered = [...chapters].sort((a, b) => a.sourceOrder - b.sourceOrder)
  return [...ordered].reverse().find((c) => !c.isRead && c.lastPageRead > 0) ??
    ordered.find((c) => !c.isRead) ?? ordered[ordered.length - 1]
}
