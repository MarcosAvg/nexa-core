import type { PersonnelListQuery } from './schemas.js'
import type { PersonnelDto } from './service.js'
import type { MediaIdentifiers, MediaTypeColumn } from './export-media.js'
import { mediaTypeColumns } from './export-media.js'
import {
  describeFilter,
  describeMappedFilter,
  describeSearch,
  filterList,
} from '../exports/filters.js'
import type { ExportColumn } from '../exports/layout.js'
import type { ExportTone } from '../exports/style.js'

const STATUS_LABELS: Record<string, string> = {
  active: 'Activo',
  blocked: 'Bloqueado',
  terminated: 'Baja',
}

const SITUATION_LABELS: Record<string, string> = {
  without_access: 'Sin acceso',
  partial: 'Parcial',
  complete: 'Completo',
}

const MEDIA_STATUS_LABELS: Record<string, string> = {
  available: 'Disponible',
  assigned: 'Asignado',
  delivered: 'Entregado',
  blocked: 'Bloqueado',
  retired: 'Baja',
}

const DAY_LABELS: Record<number, string> = {
  1: 'Lun',
  2: 'Mar',
  3: 'Mié',
  4: 'Jue',
  5: 'Vie',
  6: 'Sáb',
  7: 'Dom',
}

export type NameMaps = {
  units: Map<string, string>
  buildings: Map<string, string>
  floors: Map<string, string>
  mediaTypes: Map<string, string>
}

function statusTone(status: string): ExportTone | undefined {
  if (status === 'active') return 'success'
  if (status === 'blocked') return 'warning'
  if (status === 'terminated') return 'danger'
  return undefined
}

function situationTone(situation: string): ExportTone | undefined {
  if (situation === 'complete') return 'success'
  if (situation === 'partial') return 'warning'
  if (situation === 'without_access') return 'neutral'
  return undefined
}

function mediaSummary(
  person: PersonnelDto,
  selectedMediaTypeIds?: Set<string>,
): string {
  const media = selectedMediaTypeIds
    ? person.media.filter((item) => selectedMediaTypeIds.has(item.mediaTypeId))
    : person.media
  if (media.length === 0) return 'Sin medios'
  return media
    .map(
      (item) =>
        `${item.mediaTypeName} (${MEDIA_STATUS_LABELS[item.status] ?? item.status})`,
    )
    .join(', ')
}

function scheduleDays(person: PersonnelDto): string {
  return person.scheduleDays
    .map((day) => DAY_LABELS[day] ?? String(day))
    .join(', ')
}

export function personnelFilterSummary(
  query: PersonnelListQuery,
  maps: NameMaps,
): string[] {
  return filterList([
    describeSearch(query.search),
    describeMappedFilter('Estado', query.administrativeStatus, STATUS_LABELS),
    describeMappedFilter('Situación', query.accessSituation, SITUATION_LABELS),
    describeMappedFilter('Proceso', query.inProcess, {
      true: 'En proceso',
      false: 'Sin proceso',
    }),
    describeFilter('Unidad', query.organizationalUnitId, maps.units),
    describeFilter('Edificio', query.buildingId, maps.buildings),
    describeFilter('Piso base', query.baseFloorId, maps.floors),
    describeFilter('Tipo de medio', query.mediaTypeId, maps.mediaTypes),
  ])
}

function personnelPersonalColumns(
  maps: NameMaps,
): ExportColumn<PersonnelDto>[] {
  return [
    { group: 'Identificación', header: 'Nombre(s)', value: (p) => p.firstName },
    { group: 'Identificación', header: 'Apellidos', value: (p) => p.lastName },
    {
      group: 'Identificación',
      header: 'No. empleado',
      value: (p) => p.employeeNumber ?? '—',
      align: 'center',
    },
    {
      group: 'Identificación',
      header: 'Correo',
      value: (p) => p.email ?? '—',
      width: 26,
    },
    {
      group: 'Identificación',
      header: 'Teléfono',
      value: (p) => p.phone ?? '—',
      width: 18,
    },
    {
      group: 'Adscripción',
      header: 'Unidad organizacional',
      value: (p) => maps.units.get(p.organizationalUnitId) ?? '—',
      width: 28,
    },
    {
      group: 'Adscripción',
      header: 'Área o equipo',
      value: (p) => p.areaTeam,
      width: 22,
    },
    {
      group: 'Adscripción',
      header: 'Puesto',
      value: (p) => p.position,
      width: 22,
    },
  ]
}

function personnelLocationColumns(
  maps: NameMaps,
): ExportColumn<PersonnelDto>[] {
  return [
    {
      group: 'Ubicación',
      header: 'Edificio',
      value: (p) => maps.buildings.get(p.buildingId) ?? '—',
      width: 22,
    },
    {
      group: 'Ubicación',
      header: 'Piso base',
      value: (p) => maps.floors.get(p.baseFloorId) ?? '—',
      width: 18,
    },
    {
      group: 'Jornada',
      header: 'Días',
      value: (p) =>
        p.scheduleDays.length > 0 ? scheduleDays(p) : (p.scheduleName ?? ''),
      align: 'center',
      width: 24,
    },
    {
      group: 'Jornada',
      header: 'Entrada',
      value: (p) => p.scheduleStartTime,
      align: 'center',
      width: 14,
    },
    {
      group: 'Jornada',
      header: 'Salida',
      value: (p) => p.scheduleEndTime,
      align: 'center',
      width: 14,
    },
  ]
}

function personnelStateColumns(
  selectedMediaTypeIds?: Set<string>,
): ExportColumn<PersonnelDto>[] {
  return [
    {
      group: 'Estado',
      header: 'Estado administrativo',
      value: (p) =>
        STATUS_LABELS[p.administrativeStatus] ?? p.administrativeStatus,
      align: 'center',
      tone: (p) => statusTone(p.administrativeStatus),
    },
    {
      group: 'Estado',
      header: 'Situación de acceso',
      value: (p) => SITUATION_LABELS[p.accessSituation] ?? p.accessSituation,
      align: 'center',
      tone: (p) => situationTone(p.accessSituation),
    },
    {
      group: 'Estado',
      header: 'En proceso',
      value: (p) => (p.inProcess ? 'Sí' : 'No'),
      width: 12,
      align: 'center',
      tone: (p) => (p.inProcess ? 'info' : undefined),
    },
    {
      group: 'Medios',
      header: 'Medios asignados',
      value: (p) => mediaSummary(p, selectedMediaTypeIds),
      width: 34,
      tone: (p) =>
        mediaSummary(p, selectedMediaTypeIds) === 'Sin medios'
          ? 'neutral'
          : undefined,
    },
  ]
}

export function personnelColumns(input: {
  maps: NameMaps
  mediaTypeCatalog: MediaTypeColumn[]
  identifiers: MediaIdentifiers
  people: PersonnelDto[]
  selectedMediaTypeIds?: string[]
}): ExportColumn<PersonnelDto>[] {
  const selected =
    input.selectedMediaTypeIds && input.selectedMediaTypeIds.length > 0
      ? new Set(input.selectedMediaTypeIds)
      : undefined
  return [
    ...personnelPersonalColumns(input.maps),
    ...personnelLocationColumns(input.maps),
    ...personnelStateColumns(selected),
    ...mediaTypeColumns(
      input.mediaTypeCatalog,
      input.identifiers,
      input.people,
      input.selectedMediaTypeIds,
    ),
  ]
}
