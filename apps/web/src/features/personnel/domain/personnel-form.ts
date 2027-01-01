import type { LocationNode } from '@/features/structure'
import type { Personnel, PersonnelFormValues } from '../schemas'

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

function compareLocations(a: LocationNode, b: LocationNode): number {
  const aOrder = a.sortOrder ?? null
  const bOrder = b.sortOrder ?? null
  if (aOrder !== null && bOrder !== null && aOrder !== bOrder) {
    return aOrder - bOrder
  }
  if (aOrder !== null && bOrder === null) return -1
  if (aOrder === null && bOrder !== null) return 1
  return a.name.localeCompare(b.name, 'es')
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
    .sort(compareLocations)
}

export function buildingOptions(nodes: LocationNode[]): LocationNode[] {
  return nodes
    .filter((node) => node.semanticKind === 'building' && node.isActive)
    .sort(compareLocations)
}

export function baseFloorAfterBuildingChange(
  previousBuildingId: string,
  nextBuildingId: string,
  currentFloorId: string,
): string {
  return previousBuildingId === nextBuildingId ? currentFloorId : ''
}

export function emptyPersonnelFormValues(): PersonnelFormValues {
  return {
    firstName: '',
    lastName: '',
    employeeNumber: '',
    email: '',
    phone: '',
    organizationalUnitId: '',
    areaTeam: '',
    position: '',
    buildingId: '',
    baseFloorId: '',
    scheduleStartTime: '08:00',
    scheduleEndTime: '17:00',
    scheduleId: '',
    userId: '',
  }
}

export function personnelInitialValues(
  item: Personnel | null,
): PersonnelFormValues {
  if (!item) return emptyPersonnelFormValues()
  return {
    firstName: item.firstName,
    lastName: item.lastName,
    employeeNumber: item.employeeNumber ?? '',
    email: item.email ?? '',
    phone: item.phone ?? '',
    organizationalUnitId: item.organizationalUnitId,
    areaTeam: item.areaTeam,
    position: item.position,
    buildingId: item.buildingId,
    baseFloorId: item.baseFloorId,
    scheduleStartTime: item.scheduleStartTime,
    scheduleEndTime: item.scheduleEndTime,
    scheduleId: item.scheduleId ?? '',
    userId: item.userId ?? '',
  }
}
