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
import {
  loadFilteredPendingDeliveries,
  type PendingDeliveryPerson,
} from './pending-deliveries.js'
import type { PendingDeliveriesQuery } from './schemas.js'

const ORIGIN_LABELS: Record<string, string> = {
  assignment: 'Asignación',
  replacement: 'Reposición',
}

const STEP_LABELS: Record<string, string> = {
  program: 'Programar',
  responsiva: 'Responsiva',
  deliver: 'Entregar',
}

type DeliveryRow = {
  person: PendingDeliveryPerson
  delivery: PendingDeliveryPerson['deliveries'][number]
}

function nextAction(row: DeliveryRow): string {
  const { delivery } = row
  if (delivery.requiresProgramming && delivery.programmedAt === null) {
    return 'Programar'
  }
  if (delivery.requiresResponsiva) return 'Responsiva'
  return 'Entregar'
}

function actionTone(row: DeliveryRow): ExportTone | undefined {
  const action = nextAction(row)
  if (action === 'Programar') return 'warning'
  if (action === 'Responsiva') return 'info'
  return 'success'
}

function toRows(people: PendingDeliveryPerson[]): DeliveryRow[] {
  return people.flatMap((person) =>
    person.deliveries.map((delivery) => ({ person, delivery })),
  )
}

function toDate(value: string | null): Date | string {
  return value ? new Date(value) : '—'
}

function originTone(origin: string): ExportTone | undefined {
  if (origin === 'assignment') return 'info'
  if (origin === 'replacement') return 'violet'
  return undefined
}

function deliveryFilterSummary(
  query: PendingDeliveriesQuery,
  names: {
    types: Map<string, string>
    units: Map<string, string>
    buildings: Map<string, string>
    floors: Map<string, string>
  },
): string[] {
  return filterList([
    describeSearch(query.search),
    describeMappedFilter('Origen', query.origin, ORIGIN_LABELS),
    describeMappedFilter('Siguiente paso', query.step, STEP_LABELS),
    describeFilter('Tipo de medio', query.mediaTypeId, names.types),
    describeFilter('Unidad', query.organizationalUnitId, names.units),
    describeFilter('Edificio', query.buildingId, names.buildings),
    describeFilter('Piso base', query.baseFloorId, names.floors),
  ])
}

function personColumns(): ExportColumn<DeliveryRow>[] {
  return [
    {
      group: 'Persona',
      header: 'Persona',
      value: (r) => r.person.personName,
      width: 30,
    },
    {
      group: 'Persona',
      header: 'No. empleado',
      value: (r) => r.person.employeeNumber ?? '—',
      align: 'center',
    },
    {
      group: 'Persona',
      header: 'Correo',
      value: (r) => r.person.email ?? '—',
      width: 26,
    },
    {
      group: 'Persona',
      header: 'Puesto',
      value: (r) => r.person.position,
      width: 22,
    },
    {
      group: 'Persona',
      header: 'Área o equipo',
      value: (r) => r.person.areaTeam,
      width: 20,
    },
  ]
}

function locationColumns(): ExportColumn<DeliveryRow>[] {
  return [
    {
      group: 'Ubicación',
      header: 'Unidad organizacional',
      value: (r) => r.person.unitName ?? '—',
      width: 26,
    },
    {
      group: 'Ubicación',
      header: 'Edificio',
      value: (r) => r.person.buildingName ?? '—',
      width: 20,
    },
    {
      group: 'Ubicación',
      header: 'Piso base',
      value: (r) => r.person.floorName ?? '—',
      width: 18,
    },
    {
      group: 'Jornada',
      header: 'Horario',
      value: (r) => `${r.person.scheduleStartTime}–${r.person.scheduleEndTime}`,
      align: 'center',
    },
  ]
}

function mediaColumns(): ExportColumn<DeliveryRow>[] {
  return [
    {
      group: 'Medio',
      header: 'Tipo de medio',
      value: (r) => r.delivery.mediaTypeName,
      width: 20,
    },
    {
      group: 'Medio',
      header: 'Folio',
      value: (r) => r.delivery.identifier ?? '—',
    },
    {
      group: 'Medio',
      header: 'Origen',
      value: (r) => ORIGIN_LABELS[r.delivery.origin] ?? r.delivery.origin,
      align: 'center',
      tone: (r) => originTone(r.delivery.origin),
    },
  ]
}

function deliveryColumns(): ExportColumn<DeliveryRow>[] {
  return [
    ...personColumns(),
    ...locationColumns(),
    ...mediaColumns(),
    {
      group: 'Entrega',
      header: 'Asignado el',
      value: (r) => new Date(r.delivery.assignedAt),
      numFmt: 'dd/mm/yyyy hh:mm',
      width: 18,
      align: 'center',
    },
    {
      group: 'Entrega',
      header: 'Programado el',
      value: (r) => toDate(r.delivery.programmedAt),
      numFmt: 'dd/mm/yyyy hh:mm',
      width: 18,
      align: 'center',
    },
    {
      group: 'Entrega',
      header: 'Requiere programación',
      value: (r) => (r.delivery.requiresProgramming ? 'Sí' : 'No'),
      width: 18,
      align: 'center',
      tone: (r) => (r.delivery.requiresProgramming ? 'info' : undefined),
    },
    {
      group: 'Entrega',
      header: 'Requiere responsiva',
      value: (r) => (r.delivery.requiresResponsiva ? 'Sí' : 'No'),
      width: 18,
      align: 'center',
      tone: (r) => (r.delivery.requiresResponsiva ? 'info' : undefined),
    },
    {
      group: 'Entrega',
      header: 'Siguiente acción',
      value: (r) => nextAction(r),
      width: 16,
      align: 'center',
      tone: (r) => actionTone(r),
    },
  ]
}

export async function buildPendingDeliveriesExport(
  db: Database,
  actor: Actor,
  query: PendingDeliveriesQuery,
): Promise<Buffer> {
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
  const rows = toRows(people)
  return buildExportWorkbook({
    name: 'Por entregar',
    title: 'Medios pendientes de entrega',
    subtitle: exportSubtitle({
      organizationName: settings.organizationName,
      timezone: settings.timezone,
      count: rows.length,
      noun: 'medios pendientes',
      filters: deliveryFilterSummary(query, {
        types,
        units,
        buildings,
        floors,
      }),
    }),
    theme: EXPORT_THEMES.deliveries,
    freezeColumns: 1,
    columns: deliveryColumns(),
    rows,
  })
}
