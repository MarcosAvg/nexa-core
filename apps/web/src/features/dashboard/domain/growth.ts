import type { PersonnelGrowth } from '../schemas'

export type GrowthBreakdownKind = 'unit' | 'building' | 'floor'

export type GrowthRow = {
  id: string
  label: string
  initial: number
  final: number
  increment: number
  percent: number | null
  detail?: string[]
}

export function formatGrowthPercent(percent: number | null): string {
  return percent === null ? '—' : `${percent.toFixed(1)}%`
}

export function growthPeriodLabel(
  growth: Pick<PersonnelGrowth, 'startDate' | 'endDate'>,
): string {
  return `Del ${growth.startDate} al ${growth.endDate}`
}

function rowDelta(row: {
  initial: number
  final: number
  increment: number
  percent: number | null
}) {
  return {
    initial: row.initial,
    final: row.final,
    increment: row.increment,
    percent: row.percent,
  }
}

export function growthRows(
  growth: PersonnelGrowth,
  kind: GrowthBreakdownKind,
): GrowthRow[] {
  if (kind === 'unit') {
    return growth.byUnit.map((row) => ({
      id: row.id,
      label: row.name,
      ...rowDelta(row),
      detail: row.buildings,
    }))
  }
  if (kind === 'building') {
    return growth.byBuilding.map((row) => ({
      id: row.id,
      label: row.name,
      ...rowDelta(row),
    }))
  }
  return growth.byFloor.map((row) => ({
    id: row.floorId,
    label: `${row.buildingName} · ${row.floorName}`,
    ...rowDelta(row),
  }))
}
