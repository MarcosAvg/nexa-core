export type ScopeNode = {
  id: string
  parentId: string | null
  name: string
  sortOrder?: number | null
  detail?: string
}

export type FlatScopeNode<T extends ScopeNode = ScopeNode> = T & {
  depth: number
  hasChildren: boolean
}

function sortNodes<T extends ScopeNode>(nodes: T[]): T[] {
  return [...nodes].sort((a, b) => {
    const aOrder = a.sortOrder ?? null
    const bOrder = b.sortOrder ?? null
    if (aOrder !== null && bOrder !== null && aOrder !== bOrder) {
      return aOrder - bOrder
    }
    if (aOrder !== null && bOrder === null) return -1
    if (aOrder === null && bOrder !== null) return 1
    return a.name.localeCompare(b.name, 'es')
  })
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

export function nodeTrail<T extends ScopeNode>(nodes: T[], id: string): T[] {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const trail: T[] = []
  const seen = new Set<string>()
  let current = byId.get(id)
  while (current && !seen.has(current.id)) {
    seen.add(current.id)
    trail.unshift(current)
    current = current.parentId ? byId.get(current.parentId) : undefined
  }
  return trail
}

export function treePath<T extends ScopeNode>(nodes: T[], id: string): string {
  return nodeTrail(nodes, id)
    .map((node) => node.name)
    .join(' › ')
}

export function subtreeIds<T extends ScopeNode>(
  nodes: T[],
  rootId: string,
): Set<string> {
  const result = new Set<string>([rootId])
  let changed = true
  while (changed) {
    changed = false
    for (const node of nodes) {
      if (node.parentId && result.has(node.parentId) && !result.has(node.id)) {
        result.add(node.id)
        changed = true
      }
    }
  }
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
