import type { PersonnelDashboard } from '../schemas'

type DistributionItem = {
  id: string
  label: string
  total: number
  percent: number
}

export type DistributionGroup = {
  id: string
  label: string
  total: number
  items: DistributionItem[]
}

function percentOf(total: number, part: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0
}

function distributionItem(
  id: string,
  label: string,
  total: number,
  groupTotal: number,
): DistributionItem {
  return {
    id,
    label,
    total,
    percent: percentOf(groupTotal, total),
  }
}

export function buildingFloorGroups(
  data: Pick<PersonnelDashboard, 'byBuilding' | 'byFloor'>,
): DistributionGroup[] {
  return data.byBuilding.map((building) => ({
    id: building.buildingId,
    label: building.buildingName,
    total: building.total,
    items: data.byFloor
      .filter((floor) => floor.buildingId === building.buildingId)
      .map((floor) =>
        distributionItem(
          floor.floorId,
          floor.floorName,
          floor.total,
          building.total,
        ),
      ),
  }))
}

export function unitsByBuildingGroups(
  data: Pick<PersonnelDashboard, 'unitsByBuilding'>,
): DistributionGroup[] {
  return data.unitsByBuilding.map((building) => {
    const total = building.units.reduce((sum, unit) => sum + unit.total, 0)
    return {
      id: building.buildingId,
      label: building.buildingName,
      total,
      items: building.units.map((unit) =>
        distributionItem(unit.unitId, unit.unitName, unit.total, total),
      ),
    }
  })
}
