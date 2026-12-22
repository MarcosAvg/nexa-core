import type { LocationNode } from '@/features/structure'

function isDescendant(
  node: LocationNode,
  ancestorId: string,
  byId: Map<string, LocationNode>,
): boolean {
  const seen = new Set<string>()
  let current = byId.get(node.parentId ?? '')
  while (current && !seen.has(current.id)) {
    if (current.id === ancestorId) return true
    seen.add(current.id)
    current = byId.get(current.parentId ?? '')
  }
  return false
}

export function floorsForBuilding(
  nodes: LocationNode[],
  buildingId: string,
): LocationNode[] {
  if (!buildingId) return []
  const byId = new Map(nodes.map((node) => [node.id, node]))
  return nodes
    .filter(
      (node) =>
        node.semanticKind === 'floor' && isDescendant(node, buildingId, byId),
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
}

export function buildingOptions(nodes: LocationNode[]): LocationNode[] {
  return nodes
    .filter((node) => node.semanticKind === 'building' && node.isActive)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
}
