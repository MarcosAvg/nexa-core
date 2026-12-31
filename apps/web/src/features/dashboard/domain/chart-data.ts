import type { PersonnelDashboard } from '../schemas'

export function chartColor(index: number): string {
  return `var(--chart-${(index % 7) + 1})`
}

export type FloorSeriesEntry = {
  key: string
  buildingId: string
  buildingName: string
  floorId: string
  floorName: string
  total: number
  color: string
}

export function buildingFloorChart(
  data: Pick<PersonnelDashboard, 'byBuilding' | 'byFloor'>,
) {
  const floors: FloorSeriesEntry[] = data.byFloor.map((floor, index) => ({
    key: `floor${index}`,
    buildingId: floor.buildingId,
    buildingName: floor.buildingName,
    floorId: floor.floorId,
    floorName: floor.floorName,
    total: floor.total,
    color: chartColor(index),
  }))
  const rows = data.byBuilding.map((building) => {
    const row: Record<string, string | number> = {
      name: building.buildingName,
      total: building.total,
    }
    for (const floor of floors) {
      if (floor.buildingId === building.buildingId) row[floor.key] = floor.total
    }
    return row
  })
  return { floors, rows }
}

export type UnitSeriesEntry = {
  key: string
  buildingId: string
  buildingName: string
  unitId: string
  unitName: string
  total: number
  color: string
}

export function unitsChart(data: Pick<PersonnelDashboard, 'unitsByBuilding'>) {
  const units: UnitSeriesEntry[] = []
  const rows = data.unitsByBuilding.map((building) => {
    let total = 0
    const row: Record<string, string | number> = {
      name: building.buildingName,
    }
    for (const unit of building.units) {
      const key = `unit${units.length}`
      units.push({
        key,
        buildingId: building.buildingId,
        buildingName: building.buildingName,
        unitId: unit.unitId,
        unitName: unit.unitName,
        total: unit.total,
        color: chartColor(units.length),
      })
      row[key] = unit.total
      total += unit.total
    }
    row.total = total
    return row
  })
  return { units, rows }
}
