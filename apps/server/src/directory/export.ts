import type { Actor } from '../auth/authorization.js'
import type { Database } from '../db/client.js'
import {
  getInstanceSettings,
  type InstanceSettingsDto,
} from '../documents/settings.js'
import {
  describeFilter,
  describeSearch,
  filterList,
  loadNameMap,
} from '../exports/filters.js'
import type { ExportColumn, ExportSheet } from '../exports/layout.js'
import { EXPORT_THEMES, exportSubtitle } from '../exports/style.js'
import {
  loadUnitPathMap,
  uniqueFilePart,
  uniqueSheetName,
  zipBuffers,
} from '../exports/units.js'
import { buildExportWorkbook } from '../exports/workbook.js'
import { buildExportWorkbookMany } from '../exports/multi-workbook.js'
import type { DirectoryContactExportQuery } from './schemas.js'
import {
  loadFilteredDirectoryContacts,
  type DirectoryContactDto,
} from './service.js'

type DirectoryExportData = {
  contacts: DirectoryContactDto[]
  settings: InstanceSettingsDto
  filters: string[]
}

type UnitGroup = {
  id: string
  label: string
  contacts: DirectoryContactDto[]
}

function directoryColumns(): ExportColumn<DirectoryContactDto>[] {
  return [
    {
      group: 'Identificación',
      header: 'Nombre(s)',
      value: (contact) => contact.firstName,
    },
    {
      group: 'Identificación',
      header: 'Apellidos',
      value: (contact) => contact.lastName,
    },
    {
      group: 'Identificación',
      header: 'No. empleado',
      value: (contact) => contact.employeeNumber ?? '—',
      align: 'center',
    },
    {
      group: 'Adscripción',
      header: 'Unidad organizacional',
      value: (contact) => contact.organizationalUnitName,
      width: 30,
    },
    {
      group: 'Ubicación',
      header: 'Edificio',
      value: (contact) => contact.buildingName,
      width: 24,
    },
    {
      group: 'Ubicación',
      header: 'Piso base',
      value: (contact) => contact.baseFloorName,
      width: 18,
    },
    {
      group: 'Contacto',
      header: 'Teléfono',
      value: (contact) => contact.phone ?? '—',
      width: 18,
    },
    {
      group: 'Contacto',
      header: 'Correo',
      value: (contact) => contact.email ?? '—',
      width: 30,
    },
  ]
}

async function loadDirectoryExportData(
  db: Database,
  actor: Actor,
  query: DirectoryContactExportQuery,
): Promise<DirectoryExportData> {
  const [contacts, settings, units, buildings] = await Promise.all([
    loadFilteredDirectoryContacts(db, actor, query),
    getInstanceSettings(db),
    loadNameMap(db, 'organizational_units'),
    loadNameMap(db, 'buildings'),
  ])
  const filters = filterList([
    describeSearch(query.search),
    describeFilter('Unidad', query.organizationalUnitId, units),
    describeFilter('Edificio', query.buildingId, buildings),
  ])
  return { contacts, settings, filters }
}

function directorySheet(
  data: DirectoryExportData,
  rows: DirectoryContactDto[],
  input: { name: string; title: string; filters: string[] },
): ExportSheet<DirectoryContactDto> {
  return {
    name: input.name,
    title: input.title,
    subtitle: exportSubtitle({
      organizationName: data.settings.organizationName,
      timezone: data.settings.timezone,
      count: rows.length,
      noun: rows.length === 1 ? 'contacto' : 'contactos',
      filters: input.filters,
    }),
    theme: EXPORT_THEMES.personnel,
    freezeColumns: 2,
    columns: directoryColumns(),
    rows,
  }
}

export async function buildDirectoryContactsExport(
  db: Database,
  actor: Actor,
  query: DirectoryContactExportQuery,
): Promise<Buffer> {
  const data = await loadDirectoryExportData(db, actor, query)
  return buildExportWorkbook(
    directorySheet(data, data.contacts, {
      name: 'Directorio de contactos',
      title: 'Directorio de contactos',
      filters: data.filters,
    }),
  )
}

function groupContactsByUnit(
  contacts: DirectoryContactDto[],
  unitPaths: Map<string, string>,
): UnitGroup[] {
  const grouped = new Map<string, UnitGroup>()
  for (const contact of contacts) {
    const group = grouped.get(contact.organizationalUnitId) ?? {
      id: contact.organizationalUnitId,
      label:
        unitPaths.get(contact.organizationalUnitId) ??
        contact.organizationalUnitName,
      contacts: [],
    }
    group.contacts.push(contact)
    grouped.set(contact.organizationalUnitId, group)
  }
  const order = new Map([...unitPaths.keys()].map((id, index) => [id, index]))
  return [...grouped.values()].sort((left, right) => {
    const a = order.get(left.id) ?? Number.MAX_SAFE_INTEGER
    const b = order.get(right.id) ?? Number.MAX_SAFE_INTEGER
    return a === b ? left.label.localeCompare(right.label, 'es') : a - b
  })
}

export async function buildDirectoryContactsExportByUnit(
  db: Database,
  actor: Actor,
  query: DirectoryContactExportQuery,
): Promise<Buffer> {
  const [data, unitPaths] = await Promise.all([
    loadDirectoryExportData(db, actor, query),
    loadUnitPathMap(db),
  ])
  const groups = groupContactsByUnit(data.contacts, unitPaths)
  const used = new Set<string>()
  const sheets =
    groups.length > 0
      ? groups.map((group) =>
          directorySheet(data, group.contacts, {
            name: uniqueSheetName(group.label, used),
            title: `Directorio de contactos · ${group.label}`,
            filters: [...data.filters, `Unidad: ${group.label}`],
          }),
        )
      : [
          directorySheet(data, [], {
            name: 'Directorio de contactos',
            title: 'Directorio de contactos',
            filters: data.filters,
          }),
        ]
  return buildExportWorkbookMany(
    'Directorio de contactos por unidad',
    sheets as unknown as Array<ExportSheet<unknown>>,
  )
}

export async function buildDirectoryContactsExportZip(
  db: Database,
  actor: Actor,
  query: DirectoryContactExportQuery,
): Promise<Buffer> {
  const [data, unitPaths] = await Promise.all([
    loadDirectoryExportData(db, actor, query),
    loadUnitPathMap(db),
  ])
  const groups = groupContactsByUnit(data.contacts, unitPaths)
  const usedSlugs = new Set<string>()
  const files = await Promise.all(
    groups.map(async (group) => {
      const slug = uniqueFilePart(group.label, usedSlugs)
      const buffer = await buildExportWorkbook(
        directorySheet(data, group.contacts, {
          name: 'Directorio de contactos',
          title: 'Directorio de contactos',
          filters: [...data.filters, `Unidad: ${group.label}`],
        }),
      )
      return { name: `Directorio_Contactos_${slug}.xlsx`, buffer }
    }),
  )
  return zipBuffers(files)
}
