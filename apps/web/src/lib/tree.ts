export type ScopeNode = {
  id: string
  parentId: string | null
  name: string
  detail?: string
}

export type FlatScopeNode<T extends ScopeNode = ScopeNode> = T & {
  depth: number
  hasChildren: boolean
}

function sortNodes<T extends ScopeNode>(nodes: T[]): T[] {
  return [...nodes].sort((a, b) => a.name.localeCompare(b.name, 'es'))
}

export function flattenTree<T extends ScopeNode>(
  nodes: T[],
): FlatScopeNode<T>[] {
  const ids = new Set(nodes.map((node) => node.id))
  const children = new Map<string | null, T[]>()
  for (const node of nodes) {
    const parent =
      node.parentId === null || !ids.has(node.parentId) ? null : node.parentId
    const list = children.get(parent) ?? []
    list.push(node)
    children.set(parent, list)
  }
  const result: FlatScopeNode<T>[] = []
  const seen = new Set<string>()
  const visit = (parentId: string | null, depth: number) => {
    for (const node of sortNodes(children.get(parentId) ?? [])) {
      if (seen.has(node.id)) continue
      seen.add(node.id)
      const hasChildren = (children.get(node.id)?.length ?? 0) > 0
      result.push({ ...node, depth, hasChildren })
      visit(node.id, depth + 1)
    }
  }
  visit(null, 0)
  return result
}

export function filterTreeOptions<T extends ScopeNode>(
  options: FlatScopeNode<T>[],
  search: string,
): FlatScopeNode<T>[] {
  const query = search.trim().toLowerCase()
  if (!query) return options
  const byId = new Map(options.map((option) => [option.id, option]))
  const visible = new Set<string>()
  for (const option of options) {
    const haystack = `${option.name} ${option.detail ?? ''}`.toLowerCase()
    if (!haystack.includes(query)) continue
    let current: FlatScopeNode<T> | undefined = option
    while (current) {
      visible.add(current.id)
      current = current.parentId ? byId.get(current.parentId) : undefined
    }
  }
  return options.filter((option) => visible.has(option.id))
}
