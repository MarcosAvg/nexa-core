import type { Actor } from '../auth/authorization.js'
import type { Database } from '../db/client.js'
import {
  getInstanceSettings,
  type InstanceSettingsDto,
} from '../documents/settings.js'
import {
  describeFilter,
  describeMappedFilter,
  describeSearch,
  filterList,
  loadNameMap,
} from '../exports/filters.js'
import type { ExportSheet } from '../exports/layout.js'
import { EXPORT_THEMES, exportSubtitle } from '../exports/style.js'
import { buildExportWorkbookMany } from '../exports/multi-workbook.js'
import {
  loadUnitPathMap,
  uniqueFilePart,
  zipBuffers,
} from '../exports/units.js'
import {
  aggregateEntries,
  PROVISIONAL_ACCESS_STATUS_LABELS,
  type PersonSummary,
  type ProvisionalAccessMetrics,
} from './aggregate.js'
import { loadEntries, type ProvisionalEntryDto } from './entry-read.js'
import {
  detailColumns,
  evidenceColumns,
  reincidenceColumns,
  type EvidenceRow,
} from './export-columns.js'
import { listProvisionalReasons } from './reasons.js'
import type { ProvisionalEntryListQuery } from './schemas.js'

type FilterNames = {
  buildings: Map<string, string>
  units: Map<string, string>
  reasons: Map<string, string>
}

async function filterSummary(
  db: Database,
  query: ProvisionalEntryListQuery,
  names: FilterNames,
): Promise<string[]> {
  return filterList([
    query.from ? `Desde: ${query.from}` : null,
    query.to ? `Hasta: ${query.to}` : null,
    describeFilter('Edificio', query.buildingId, names.buildings),
    describeFilter('Unidad', query.organizationalUnitId, names.units),
    describeFilter('Motivo', query.reasonId, names.reasons),
    describeMappedFilter(
      'Estado',
      query.status,
      PROVISIONAL_ACCESS_STATUS_LABELS,
    ),
    describeSearch(query.search),
  ])
}

function evidenceRows(metrics: ProvisionalAccessMetrics): EvidenceRow[] {
  const row = (
    section: string,
    concept: string,
    value: number | string,
    share?: number,
  ): EvidenceRow => ({
    section,
    concept,
    value,
    percent: share === undefined ? '—' : `${share}%`,
  })
  const rows: EvidenceRow[] = [
    row('Indicadores', 'Total de registros', metrics.total, 100),
    row('Indicadores', 'Personas únicas', metrics.uniquePeople),
    row('Indicadores', 'Promedio por persona', metrics.averagePerPerson),
    row('Indicadores', 'Reincidentes (≥2)', metrics.recurrent),
    row('Indicadores', 'Frecuentes (≥3)', metrics.frequent),
    row('Indicadores', 'Motivos distintos', metrics.distinctReasons),
    row('Indicadores', 'Operadores', metrics.byOperator.length),
  ]
  if (metrics.topReason) {
    rows.push(
      row(
        'Indicadores',
        `Motivo principal: ${metrics.topReason.name}`,
        metrics.topReason.count,
      ),
    )
  }
  for (const item of metrics.byReason) {
    rows.push(row('Motivos', item.reasonName, item.count, item.percent))
  }
  for (const item of metrics.byBuilding) {
    rows.push(row('Edificios', item.name, item.count, item.percent))
  }
  for (const item of metrics.byUnit) {
    rows.push(row('Unidades', item.name, item.count, item.percent))
  }
  for (const item of metrics.byStatus) {
    rows.push(
      row(
        'Estado al registrar',
        PROVISIONAL_ACCESS_STATUS_LABELS[item.status],
        item.count,
        item.percent,
      ),
    )
  }
  for (const item of metrics.byOperator) {
    rows.push(row('Operadores', item.name, item.count, item.percent))
  }
  return rows
}

function evidenceSheet(
  metrics: ProvisionalAccessMetrics,
  subtitle: string,
): ExportSheet<EvidenceRow> {
  return {
    name: 'Evidencia',
    title: 'Acceso provisional · Evidencia',
    subtitle,
    theme: EXPORT_THEMES.provisionalAccess,
    columns: evidenceColumns(),
    rows: evidenceRows(metrics),
  }
}

function reincidenceSheet(
  metrics: ProvisionalAccessMetrics,
  subtitle: string,
): ExportSheet<PersonSummary> {
  return {
    name: 'Reincidencia',
    title: 'Acceso provisional · Reincidencia por persona',
    subtitle,
    theme: EXPORT_THEMES.provisionalAccess,
    columns: reincidenceColumns(),
    rows: metrics.people,
  }
}

function detailSheet(
  entries: ProvisionalEntryDto[],
  subtitle: string,
): ExportSheet<ProvisionalEntryDto> {
  return {
    name: 'Detalle',
    title: 'Acceso provisional · Detalle',
    subtitle,
    theme: EXPORT_THEMES.provisionalAccess,
    columns: detailColumns(),
    rows: entries,
  }
}

function provisionalBook(input: {
  entries: ProvisionalEntryDto[]
  settings: InstanceSettingsDto
  filters: string[]
}): Promise<Buffer> {
  const metrics = aggregateEntries(input.entries, input.settings.timezone)
  const subtitle = (count: number, noun: string) =>
    exportSubtitle({
      organizationName: input.settings.organizationName,
      timezone: input.settings.timezone,
      count,
      noun,
      filters: input.filters,
    })
  const sheets = [
    evidenceSheet(metrics, subtitle(input.entries.length, 'registros')),
    reincidenceSheet(metrics, subtitle(metrics.people.length, 'personas')),
    detailSheet(input.entries, subtitle(input.entries.length, 'registros')),
  ] as unknown as Array<ExportSheet<unknown>>
  return buildExportWorkbookMany('Acceso provisional', sheets)
}

export async function buildProvisionalAccessExport(
  db: Database,
  actor: Actor,
  query: ProvisionalEntryListQuery,
): Promise<Buffer> {
  const [entries, settings, buildings, units, reasons] = await Promise.all([
    loadEntries(db, actor, query),
    getInstanceSettings(db),
    loadNameMap(db, 'buildings'),
    loadNameMap(db, 'organizational_units'),
    listProvisionalReasons(db),
  ])
  const filters = await filterSummary(db, query, {
    buildings,
    units,
    reasons: new Map(reasons.map((reason) => [reason.id, reason.name])),
  })
  return provisionalBook({ entries, settings, filters })
}

export async function buildProvisionalAccessExportZip(
  db: Database,
  actor: Actor,
  query: ProvisionalEntryListQuery,
): Promise<Buffer> {
  const [entries, settings, buildings, units, reasons, unitPaths] =
    await Promise.all([
      loadEntries(db, actor, query),
      getInstanceSettings(db),
      loadNameMap(db, 'buildings'),
      loadNameMap(db, 'organizational_units'),
      listProvisionalReasons(db),
      loadUnitPathMap(db),
    ])
  const baseFilters = await filterSummary(db, query, {
    buildings,
    units,
    reasons: new Map(reasons.map((reason) => [reason.id, reason.name])),
  })
  const grouped = new Map<string, ProvisionalEntryDto[]>()
  for (const entry of entries) {
    const list = grouped.get(entry.organizationalUnitId) ?? []
    list.push(entry)
    grouped.set(entry.organizationalUnitId, list)
  }
  const order = new Map([...unitPaths.keys()].map((id, index) => [id, index]))
  const groups = [...grouped.entries()].sort((left, right) => {
    const a = order.get(left[0]) ?? Number.MAX_SAFE_INTEGER
    const b = order.get(right[0]) ?? Number.MAX_SAFE_INTEGER
    return a === b ? 0 : a - b
  })
  const usedSlugs = new Set<string>()
  const files = await Promise.all(
    groups.map(async ([unitId, unitEntries]) => {
      const label =
        unitPaths.get(unitId) ??
        unitEntries[0]?.organizationalUnitName ??
        'Sin unidad'
      const slug = uniqueFilePart(label, usedSlugs)
      const buffer = await provisionalBook({
        entries: unitEntries,
        settings,
        filters: [...baseFilters, `Unidad: ${label}`],
      })
      return { name: `Acceso_Provisional_${slug}.xlsx`, buffer }
    }),
  )
  return zipBuffers(files)
}
