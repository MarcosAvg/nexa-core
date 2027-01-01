import type { Actor } from '../auth/authorization.js'
import type { Database } from '../db/client.js'
import {
  getInstanceSettings,
  type InstanceSettingsDto,
} from '../documents/settings.js'
import { loadNameMap } from '../exports/filters.js'
import type { ExportSheet } from '../exports/layout.js'
import { EXPORT_THEMES, exportSubtitle } from '../exports/style.js'
import {
  loadUnitPathMap,
  uniqueFilePart,
  uniqueSheetName,
  zipBuffers,
} from '../exports/units.js'
import { buildExportWorkbook } from '../exports/workbook.js'
import { buildExportWorkbookMany } from '../exports/multi-workbook.js'
import {
  deliveryColumns,
  deliveryFilterSummary,
  toRows,
  type DeliveryFilterNames,
  type DeliveryRow,
} from './export-columns.js'
import {
  loadFilteredPendingDeliveries,
  type PendingDeliveryPerson,
} from './pending-deliveries.js'
import type { PendingDeliveriesQuery } from './schemas.js'

type DeliveryExportData = {
  people: PendingDeliveryPerson[]
  settings: InstanceSettingsDto
  names: DeliveryFilterNames
}

type UnitGroup = {
  id: string
  label: string
  people: PendingDeliveryPerson[]
}

async function loadDeliveryExportData(
  db: Database,
  actor: Actor,
  query: PendingDeliveriesQuery,
): Promise<DeliveryExportData> {
  const [people, settings, types, units, buildings, floors] = await Promise.all(
    [
      loadFilteredPendingDeliveries(db, actor, query),
      getInstanceSettings(db),
      loadNameMap(db, 'media_types'),
      loadNameMap(db, 'organizational_units'),
      loadNameMap(db, 'buildings'),
      loadNameMap(db, 'floors'),
    ],
  )
  return {
    people,
    settings,
    names: { types, units, buildings, floors },
  }
}

function deliverySheet(
  data: DeliveryExportData,
  rows: DeliveryRow[],
  input: { name: string; title: string; filters: string[] },
): ExportSheet<DeliveryRow> {
  return {
    name: input.name,
    title: input.title,
    subtitle: exportSubtitle({
      organizationName: data.settings.organizationName,
      timezone: data.settings.timezone,
      count: rows.length,
      noun: 'medios pendientes',
      filters: input.filters,
    }),
    theme: EXPORT_THEMES.deliveries,
    freezeColumns: 1,
    columns: deliveryColumns(),
    rows,
  }
}

export async function buildPendingDeliveriesExport(
  db: Database,
  actor: Actor,
  query: PendingDeliveriesQuery,
): Promise<Buffer> {
  const data = await loadDeliveryExportData(db, actor, query)
  const rows = toRows(data.people)
  return buildExportWorkbook(
    deliverySheet(data, rows, {
      name: 'Por entregar',
      title: 'Medios pendientes de entrega',
      filters: deliveryFilterSummary(query, data.names),
    }),
  )
}

function groupPeopleByUnit(
  people: PendingDeliveryPerson[],
  unitPaths: Map<string, string>,
  names: DeliveryFilterNames,
): UnitGroup[] {
  const grouped = new Map<
    string,
    { label: string; people: PendingDeliveryPerson[] }
  >()
  for (const person of people) {
    const id = person.organizationalUnitId ?? '__none__'
    const label = person.organizationalUnitId
      ? (unitPaths.get(person.organizationalUnitId) ??
        person.unitName ??
        names.units.get(person.organizationalUnitId) ??
        'Sin unidad')
      : 'Sin unidad'
    const group = grouped.get(id) ?? { label, people: [] }
    group.people.push(person)
    grouped.set(id, group)
  }
  const order = new Map([...unitPaths.keys()].map((id, index) => [id, index]))
  return [...grouped.entries()]
    .map(([id, group]) => ({ id, label: group.label, people: group.people }))
    .sort((left, right) => {
      const a = order.get(left.id) ?? Number.MAX_SAFE_INTEGER
      const b = order.get(right.id) ?? Number.MAX_SAFE_INTEGER
      return a === b ? left.label.localeCompare(right.label, 'es') : a - b
    })
}

export async function buildPendingDeliveriesExportByUnit(
  db: Database,
  actor: Actor,
  query: PendingDeliveriesQuery,
): Promise<Buffer> {
  const [data, unitPaths] = await Promise.all([
    loadDeliveryExportData(db, actor, query),
    loadUnitPathMap(db),
  ])
  const groups = groupPeopleByUnit(data.people, unitPaths, data.names)
  const baseFilters = deliveryFilterSummary(query, data.names)
  const used = new Set<string>()
  const sheets =
    groups.length > 0
      ? groups.map((group) =>
          deliverySheet(data, toRows(group.people), {
            name: uniqueSheetName(group.label, used),
            title: `Medios pendientes de entrega · ${group.label}`,
            filters: [...baseFilters, `Unidad: ${group.label}`],
          }),
        )
      : [
          deliverySheet(data, [], {
            name: 'Por entregar',
            title: 'Medios pendientes de entrega',
            filters: baseFilters,
          }),
        ]
  return buildExportWorkbookMany(
    'Por entregar por unidad',
    sheets as unknown as Array<ExportSheet<unknown>>,
  )
}

export async function buildPendingDeliveriesExportZip(
  db: Database,
  actor: Actor,
  query: PendingDeliveriesQuery,
): Promise<Buffer> {
  const [data, unitPaths] = await Promise.all([
    loadDeliveryExportData(db, actor, query),
    loadUnitPathMap(db),
  ])
  const groups = groupPeopleByUnit(data.people, unitPaths, data.names)
  const baseFilters = deliveryFilterSummary(query, data.names)
  const usedSlugs = new Set<string>()
  const files = await Promise.all(
    groups.map(async (group) => {
      const slug = uniqueFilePart(group.label, usedSlugs)
      const buffer = await buildExportWorkbook(
        deliverySheet(data, toRows(group.people), {
          name: 'Por entregar',
          title: 'Medios pendientes de entrega',
          filters: [...baseFilters, `Unidad: ${group.label}`],
        }),
      )
      return { name: `Por_Entregar_${slug}.xlsx`, buffer }
    }),
  )
  return zipBuffers(files)
}
