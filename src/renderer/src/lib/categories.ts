export type Category = { id: number; name: string; default: boolean; order: number; mangas: { totalCount: number } }
export type CategoryResponse = { categories: { nodes: Category[] } }

/** Hide the built-in bucket and only its empty, restored duplicate. Never delete categories. */
export function visibleCategories(nodes: Category[]): Category[] {
  const builtIn = nodes.find(c => c.default)?.name
  return nodes.filter(c => !c.default && !(c.name === builtIn && c.mangas.totalCount === 0))
    .sort((a,b) => a.order - b.order)
}
