/** Order writes per chapter, but allow unrelated chapters to save in parallel. */
export function createProgressQueue<T extends { id: number }>() {
  const pending = new Map<number, Promise<unknown>>()
  return function enqueue<R>(value: T, write: (value: T) => Promise<R>): Promise<R> {
    const previous = pending.get(value.id)
    const next = (previous ?? Promise.resolve()).catch(() => undefined).then(() => write(value))
    pending.set(value.id, next)
    const cleanup = () => { if (pending.get(value.id) === next) pending.delete(value.id) }
    void next.then(cleanup, cleanup)
    return next
  }
}
