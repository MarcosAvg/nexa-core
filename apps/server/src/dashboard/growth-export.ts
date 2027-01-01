import type { Actor } from '../auth/authorization.js'
import type { Database } from '../db/client.js'
import { getInstanceSettings } from '../documents/settings.js'
import { loadNameMap } from '../exports/filters.js'
import type { ExportColumn, ExportSheet } from '../exports/layout.js'
import {
  EXPORT_THEMES,
  exportSubtitle,
  type ExportTone,
} from '../exports/style.js'
import { buildExportWorkbookMany } from '../exports/multi-workbook.js'
import {
  getPersonnelGrowth,
  type GrowthDelta,
  type GrowthFloorRow,
  type GrowthGroupRow,
  type GrowthUnitRow,
  type PersonnelGrowthDto,
} from './growth.js'
import type { PersonnelGrowthQuery } from './schemas.js'

type SummaryRow = {
  indicator: string
  value: string | number
  percent: number | null
}

function percentValue(percent: number | null): number | string {
  return percent === null ? '—' : percent / 100
}

function percentTone(percent: number | null): ExportTone | undefined {
  if (percent === null || percent === 0) return undefined
  return percent > 0 ? 'success' : 'danger'
}

function summaryRows(growth: PersonnelGrowthDto): SummaryRow[] {
  return [
    {
      indicator: 'Periodo',
      value: `${growth.startDate} a ${growth.endDate}`,
      percent: null,
    },
    {
      indicator: 'Inicial',
      value: growth.totals.initial,
      percent: null,
    },
    {
      indicator: 'Final',
      value: growth.totals.final,
      percent: null,
    },
    {
      indicator: 'Incremento',
      value: growth.totals.increment,
      percent: null,
    },
    {
      indicator: 'Porcentaje',
      value: '—',
      percent:
        growth.totals.percent === null ? null : growth.totals.percent / 100,
    },
  ]
}

function summaryColumns(): ExportColumn<SummaryRow>[] {
  return [
    {
      group: 'Resumen',
      header: 'Indicador',
      width: 24,
      value: (row) => row.indicator,
      align: 'left',
    },
    {
      group: 'Resumen',
      header: 'Valor',
      width: 20,
      value: (row) => row.value,
      align: 'center',
    },
    {
      group: 'Resumen',
      header: 'Porcentaje',
      width: 14,
      value: (row) => (row.percent === null ? '—' : row.percent),
      numFmt: '0.0%',
      align: 'center',
      tone: (row) =>
        row.indicator === 'Porcentaje'
          ? percentTone(row.percent === null ? null : row.percent * 100)
          : undefined,
    },
  ]
}

function deltaColumns<T extends GrowthDelta>(): ExportColumn<T>[] {
  return [
    {
      group: 'Crecimiento',
      header: 'Inicial',
      width: 12,
      value: (row) => row.initial,
      align: 'center',
    },
    {
      group: 'Crecimiento',
      header: 'Final',
      width: 12,
      value: (row) => row.final,
      align: 'center',
    },
    {
      group: 'Crecimiento',
      header: 'Incremento',
      width: 14,
      value: (row) => row.increment,
      align: 'center',
    },
    {
      group: 'Crecimiento',
      header: 'Porcentaje',
      width: 14,
      value: (row) => percentValue(row.percent),
      numFmt: '0.0%',
      align: 'center',
      tone: (row) => percentTone(row.percent),
    },
  ]
}

function unitColumns(): ExportColumn<GrowthUnitRow>[] {
  return [
    {
      group: 'Unidad',
      header: 'Unidad',
      width: 30,
      value: (row) => row.name,
    },
    {
      group: 'Unidad',
      header: 'Edificios',
      width: 30,
      value: (row) => row.buildings.join(', '),
    },
    ...deltaColumns<GrowthUnitRow>(),
  ]
}

function buildingColumns(): ExportColumn<GrowthGroupRow>[] {
  return [
    {
      group: 'Edificio',
      header: 'Edificio',
      width: 30,
      value: (row) => row.name,
    },
    ...deltaColumns<GrowthGroupRow>(),
  ]
}

function floorColumns(): ExportColumn<GrowthFloorRow>[] {
  return [
    {
      group: 'Ubicación',
      header: 'Edificio',
      width: 26,
      value: (row) => row.buildingName,
    },
    {
      group: 'Ubicación',
      header: 'Piso',
      width: 24,
      value: (row) => row.floorName,
    },
    ...deltaColumns<GrowthFloorRow>(),
  ]
}

function growthSheet<T>(input: {
  name: string
  title: string
  subtitle: string
  columns: ExportColumn<T>[]
  rows: T[]
}): ExportSheet<T> {
  return {
    name: input.name,
    title: `Crecimiento de plantilla · ${input.title}`,
    subtitle: input.subtitle,
    theme: EXPORT_THEMES.personnel,
    columns: input.columns,
    rows: input.rows,
  }
}

export async function buildPersonnelGrowthExport(
  db: Database,
  actor: Actor,
  query: PersonnelGrowthQuery,
): Promise<Buffer> {
  const [growth, settings, mediaTypes] = await Promise.all([
    getPersonnelGrowth(db, actor, query),
    getInstanceSettings(db),
    loadNameMap(db, 'media_types'),
  ])
  const filters = [
    `Periodo: ${growth.startDate} a ${growth.endDate}`,
    `Zona horaria: ${settings.timezone}`,
  ]
  if (query.mediaTypeId) {
    filters.push(
      `Tipo de medio: ${mediaTypes.get(query.mediaTypeId) ?? query.mediaTypeId}`,
    )
  }
  const subtitle = exportSubtitle({
    organizationName: settings.organizationName,
    timezone: settings.timezone,
    count: growth.totals.final,
    noun: 'personas',
    filters,
  })
  const sheets = [
    growthSheet({
      name: 'Resumen',
      title: 'Resumen',
      subtitle,
      columns: summaryColumns(),
      rows: summaryRows(growth),
    }),
    growthSheet({
      name: 'Unidades',
      title: 'Unidades',
      subtitle,
      columns: unitColumns(),
      rows: growth.byUnit,
    }),
    growthSheet({
      name: 'Edificios',
      title: 'Edificios',
      subtitle,
      columns: buildingColumns(),
      rows: growth.byBuilding,
    }),
    growthSheet({
      name: 'Pisos',
      title: 'Pisos',
      subtitle,
      columns: floorColumns(),
      rows: growth.byFloor,
    }),
  ] as unknown as Array<ExportSheet<unknown>>
  return buildExportWorkbookMany('Crecimiento de plantilla', sheets)
}
