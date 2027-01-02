import type { Actor } from '../auth/authorization.js'
import type { Database } from '../db/client.js'
import {
  getInstanceSettings,
  type InstanceSettingsDto,
} from '../documents/settings.js'
import type { ExportSheet } from '../exports/layout.js'
import { EXPORT_THEMES, exportSubtitle } from '../exports/style.js'
import {
  loadUnitPathMap,
  uniqueFilePart,
  uniqueSheetName,
  zipBuffers,
} from '../exports/units.js'
import { buildExportWorkbook, exportFileName } from '../exports/workbook.js'
import { buildExportWorkbookMany } from '../exports/multi-workbook.js'
import {
  loadMediaIdentifiers,
  loadMediaTypeColumns,
  type MediaIdentifiers,
  type MediaTypeColumn,
} from './export-media.js'
import {
  personnelColumns,
  personnelFilterSummary,
  type NameMaps,
} from './export-columns.js'
import { loadFilteredPersonnel, type PersonnelDto } from './service.js'
import type { PersonnelExportQuery } from './schemas.js'
import { loadNameMap } from '../exports/filters.js'

type PersonnelExportData = {
  people: PersonnelDto[]
  settings: InstanceSettingsDto
  maps: NameMaps
  mediaTypeCatalog: MediaTypeColumn[]
  identifiers: MediaIdentifiers
  selectedMediaTypeIds?: string[]
}

type UnitGroup = {
  id: string
  label: string
  people: PersonnelDto[]
}

async function loadPersonnelExportData(
  db: Database,
  actor: Actor,
  query: PersonnelExportQuery,
): Promise<PersonnelExportData> {
  const [people, settings, units, buildings, floors, mediaTypeCatalog] =
    await Promise.all([
      loadFilteredPersonnel(db, actor, query),
      getInstanceSettings(db),
      loadNameMap(db, 'organizational_units'),
      loadNameMap(db, 'buildings'),
      loadNameMap(db, 'floors'),
      loadMediaTypeColumns(db),
    ])
  const identifiers = await loadMediaIdentifiers(
    db,
    people.map((person) => person.id),
  )
  const mediaTypes = new Map(
    mediaTypeCatalog.map((type) => [type.id, type.name]),
  )
  const selectedMediaTypeIds =
    query.exportMediaTypeId && query.exportMediaTypeId.length > 0
      ? query.exportMediaTypeId
      : undefined
  return {
    people,
    settings,
    maps: { units, buildings, floors, mediaTypes },
    mediaTypeCatalog,
    identifiers,
    selectedMediaTypeIds,
  }
}

function personnelSheet(
  data: PersonnelExportData,
  rows: PersonnelDto[],
  input: { name: string; title: string; filters: string[] },
): ExportSheet<PersonnelDto> {
  return {
    name: input.name,
    title: input.title,
    subtitle: exportSubtitle({
      organizationName: data.settings.organizationName,
      timezone: data.settings.timezone,
      count: rows.length,
      noun: 'personas',
      filters: input.filters,
    }),
    theme: EXPORT_THEMES.personnel,
    freezeColumns: 2,
    columns: personnelColumns({
      maps: data.maps,
      mediaTypeCatalog: data.mediaTypeCatalog,
      identifiers: data.identifiers,
      people: data.people,
      selectedMediaTypeIds: data.selectedMediaTypeIds,
    }),
    rows,
  }
}

export async function buildPersonnelExport(
  db: Database,
  actor: Actor,
  query: PersonnelExportQuery,
): Promise<Buffer> {
  const data = await loadPersonnelExportData(db, actor, query)
  return buildExportWorkbook(
    personnelSheet(data, data.people, {
      name: 'Personal',
      title: 'Personal',
      filters: personnelFilterSummary(query, data.maps),
    }),
  )
}

function unitLabel(
  id: string,
  unitPaths: Map<string, string>,
  maps: NameMaps,
): string {
  return unitPaths.get(id) ?? maps.units.get(id) ?? 'Sin unidad'
}

function groupPeopleByUnit(
  people: PersonnelDto[],
  unitPaths: Map<string, string>,
  maps: NameMaps,
): UnitGroup[] {
  const grouped = new Map<string, PersonnelDto[]>()
  for (const person of people) {
    const list = grouped.get(person.organizationalUnitId) ?? []
    list.push(person)
    grouped.set(person.organizationalUnitId, list)
  }
  const order = new Map([...unitPaths.keys()].map((id, index) => [id, index]))
  return [...grouped.entries()]
    .map(([id, rows]) => ({
      id,
      label: unitLabel(id, unitPaths, maps),
      people: rows,
    }))
    .sort((left, right) => {
      const a = order.get(left.id) ?? Number.MAX_SAFE_INTEGER
      const b = order.get(right.id) ?? Number.MAX_SAFE_INTEGER
      return a === b ? left.label.localeCompare(right.label, 'es') : a - b
    })
}

export async function buildPersonnelExportByUnit(
  db: Database,
  actor: Actor,
  query: PersonnelExportQuery,
): Promise<Buffer> {
  const [data, unitPaths] = await Promise.all([
    loadPersonnelExportData(db, actor, query),
    loadUnitPathMap(db),
  ])
  const groups = groupPeopleByUnit(data.people, unitPaths, data.maps)
  const baseFilters = personnelFilterSummary(query, data.maps)
  const used = new Set<string>()
  const sheets =
    groups.length > 0
      ? groups.map((group) =>
          personnelSheet(data, group.people, {
            name: uniqueSheetName(group.label, used),
            title: `Personal · ${group.label}`,
            filters: [...baseFilters, `Unidad: ${group.label}`],
          }),
        )
      : [
          personnelSheet(data, [], {
            name: 'Personal',
            title: 'Personal',
            filters: baseFilters,
          }),
        ]
  return buildExportWorkbookMany(
    'Personal por unidad',
    sheets as unknown as Array<ExportSheet<unknown>>,
  )
}

export async function buildPersonnelExportZip(
  db: Database,
  actor: Actor,
  query: PersonnelExportQuery,
): Promise<Buffer> {
  const [data, unitPaths] = await Promise.all([
    loadPersonnelExportData(db, actor, query),
    loadUnitPathMap(db),
  ])
  const groups = groupPeopleByUnit(data.people, unitPaths, data.maps)
  const baseFilters = personnelFilterSummary(query, data.maps)
  const usedSlugs = new Set<string>()
  const files = await Promise.all(
    groups.map(async (group) => {
      const slug = uniqueFilePart(group.label, usedSlugs)
      const buffer = await buildExportWorkbook(
        personnelSheet(data, group.people, {
          name: 'Personal',
          title: 'Personal',
          filters: [...baseFilters, `Unidad: ${group.label}`],
        }),
      )
      return { name: exportFileName(`Personal_${slug}`), buffer }
    }),
  )
  return zipBuffers(files)
}
