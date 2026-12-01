/** Resume the furthest unfinished chapter with saved progress, then the first unread. */
export function chapterToResume<T extends {
  id: number
  sourceOrder: number
  isRead: boolean
  lastPageRead: number
}>(chapters: T[], localChapterId?: number): T | undefined {
  const ordered = [...chapters].sort((a, b) => a.sourceOrder - b.sourceOrder)
  const local = ordered.find((c) => c.id === localChapterId && !c.isRead)
  if (local) return local
  return [...ordered].reverse().find((c) => !c.isRead && c.lastPageRead > 0) ??
    ordered.find((c) => !c.isRead) ?? ordered[ordered.length - 1]
}
