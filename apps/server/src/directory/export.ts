import type { Actor } from '../auth/authorization.js'
import type { Database } from '../db/client.js'
import { getInstanceSettings } from '../documents/settings.js'
import {
  describeFilter,
  describeSearch,
  filterList,
  loadNameMap,
} from '../exports/filters.js'
import type { ExportColumn } from '../exports/layout.js'
import { EXPORT_THEMES, exportSubtitle } from '../exports/style.js'
import { buildExportWorkbook } from '../exports/workbook.js'
import type { DirectoryContactExportQuery } from './schemas.js'
import {
  loadFilteredDirectoryContacts,
  type DirectoryContactDto,
} from './service.js'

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

export async function buildDirectoryContactsExport(
  db: Database,
  actor: Actor,
  query: DirectoryContactExportQuery,
): Promise<Buffer> {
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
  return buildExportWorkbook({
    name: 'Directorio de contactos',
    title: 'Directorio de contactos',
    subtitle: exportSubtitle({
      organizationName: settings.organizationName,
      timezone: settings.timezone,
      count: contacts.length,
      noun: contacts.length === 1 ? 'contacto' : 'contactos',
      filters,
    }),
    theme: EXPORT_THEMES.personnel,
    freezeColumns: 2,
    columns: directoryColumns(),
    rows: contacts,
  })
}
