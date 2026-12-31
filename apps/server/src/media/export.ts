import type { Actor } from '../auth/authorization.js'
import type { Database } from '../db/client.js'
import { getInstanceSettings } from '../documents/settings.js'
import {
  describeFilter,
  describeMappedFilter,
  describeSearch,
  filterList,
  loadNameMap,
} from '../exports/filters.js'
import type { ExportColumn } from '../exports/layout.js'
import {
  EXPORT_THEMES,
  exportSubtitle,
  type ExportTone,
} from '../exports/style.js'
import { buildExportWorkbook } from '../exports/workbook.js'
import { loadFilteredMedia } from './list.js'
import type { MediaDto } from './inventory.js'
import type { MediaListQuery } from './schemas.js'

const STATUS_LABELS: Record<string, string> = {
  available: 'Disponible',
  assigned: 'Asignado',
  delivered: 'Entregado',
  blocked: 'Bloqueado',
  retired: 'Baja',
}

function statusTone(status: string): ExportTone | undefined {
  if (status === 'available') return 'info'
  if (status === 'assigned') return 'violet'
  if (status === 'delivered') return 'success'
  if (status === 'blocked') return 'warning'
  if (status === 'retired') return 'danger'
  return undefined
}

function yesNo(value: boolean): string {
  return value ? 'Sí' : 'No'
}

function mediaFilterSummary(
  query: MediaListQuery,
  names: {
    types: Map<string, string>
    buildings: Map<string, string>
    units: Map<string, string>
  },
): string[] {
  return filterList([
    describeSearch(query.search),
    describeMappedFilter('Estado', query.status, STATUS_LABELS),
    describeFilter('Tipo de medio', query.mediaTypeId, names.types),
    describeFilter('Edificio', query.buildingId, names.buildings),
    describeFilter('Unidad', query.organizationalUnitId, names.units),
  ])
}

function identityColumns(): ExportColumn<MediaDto>[] {
  return [
    {
      group: 'Identificación',
      header: 'Tipo de medio',
      value: (m) => m.mediaTypeName,
      width: 22,
    },
    {
      group: 'Identificación',
      header: 'Folio',
      value: (m) => m.identifier ?? '—',
      width: 20,
    },
  ]
}

function assignmentColumns(): ExportColumn<MediaDto>[] {
  return [
    {
      group: 'Asignación',
      header: 'Persona asignada',
      value: (m) => m.assignedPersonName ?? 'Sin asignar',
      width: 30,
    },
    {
      group: 'Asignación',
      header: 'Estado',
      value: (m) => STATUS_LABELS[m.status] ?? m.status,
      align: 'center',
      tone: (m) => statusTone(m.status),
    },
  ]
}

function typeColumns(buildings: Map<string, string>): ExportColumn<MediaDto>[] {
  return [
    {
      group: 'Configuración del tipo',
      header: 'Edificios del tipo',
      value: (m) =>
        m.typeBuildingIds.map((id) => buildings.get(id) ?? id).join(', ') ||
        '—',
      width: 30,
    },
    {
      group: 'Configuración del tipo',
      header: 'Requiere programación',
      value: (m) => yesNo(m.requiresProgramming),
      width: 18,
      align: 'center',
      tone: (m) => (m.requiresProgramming ? 'info' : undefined),
    },
    {
      group: 'Configuración del tipo',
      header: 'Requiere responsiva',
      value: (m) => yesNo(m.requiresResponsiva),
      width: 18,
      align: 'center',
      tone: (m) => (m.requiresResponsiva ? 'info' : undefined),
    },
    {
      group: 'Configuración del tipo',
      header: 'Requiere identificador',
      value: (m) => yesNo(m.requiresIdentifier),
      width: 18,
      align: 'center',
      tone: (m) => (m.requiresIdentifier ? 'info' : undefined),
    },
  ]
}

function auditColumns(): ExportColumn<MediaDto>[] {
  return [
    {
      group: 'Registro',
      header: 'Creado',
      value: (m) => new Date(m.createdAt),
      numFmt: 'dd/mm/yyyy hh:mm',
      width: 18,
      align: 'center',
    },
    {
      group: 'Registro',
      header: 'Actualizado',
      value: (m) => new Date(m.updatedAt),
      numFmt: 'dd/mm/yyyy hh:mm',
      width: 18,
      align: 'center',
    },
  ]
}

function mediaColumns(
  buildings: Map<string, string>,
): ExportColumn<MediaDto>[] {
  return [
    ...identityColumns(),
    ...assignmentColumns(),
    ...typeColumns(buildings),
    ...auditColumns(),
  ]
}

export async function buildMediaExport(
  db: Database,
  actor: Actor,
  query: MediaListQuery,
): Promise<Buffer> {
  const [media, settings, buildings, types, units] = await Promise.all([
    loadFilteredMedia(db, actor, query),
    getInstanceSettings(db),
    loadNameMap(db, 'buildings'),
    loadNameMap(db, 'media_types'),
    loadNameMap(db, 'organizational_units'),
  ])
  return buildExportWorkbook({
    name: 'Medios',
    title: 'Medios de acceso',
    subtitle: exportSubtitle({
      organizationName: settings.organizationName,
      timezone: settings.timezone,
      count: media.length,
      noun: 'medios',
      filters: mediaFilterSummary(query, { types, buildings, units }),
    }),
    theme: EXPORT_THEMES.media,
    freezeColumns: 2,
    columns: mediaColumns(buildings),
    rows: media,
  })
}
