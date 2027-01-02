import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'
import { looseSearchCondition } from '../db/search.js'
import { activeAssignmentForMedia } from '../media/replacement.js'
import { loadMediaRow } from '../media/inventory.js'
import {
  normalizePersonName,
  similarPersonNames,
} from '../personnel/name-match.js'
import { loadPersonnelRow, type PersonnelRow } from '../personnel/repository.js'
import type { TicketRow } from './repository.js'
import { parseAccessPayload } from './schemas.js'

const ACTIVE_STATUSES = ['open', 'in_progress', 'paused']

function normalizeText(value: unknown): string | null {
  if (value === null || value === undefined) return null
  const text = String(value).trim()
  return text === '' ? null : text
}

type FieldCheck = {
  key: string
  value: (row: PersonnelRow) => unknown
}

const PERSON_FIELDS: FieldCheck[] = [
  { key: 'firstName', value: (row) => row.first_name },
  { key: 'lastName', value: (row) => row.last_name },
  { key: 'employeeNumber', value: (row) => row.employee_number },
  { key: 'email', value: (row) => row.email?.toLowerCase() },
  { key: 'organizationalUnitId', value: (row) => row.organizational_unit_id },
  { key: 'areaTeam', value: (row) => row.area_team },
  { key: 'position', value: (row) => row.position },
  { key: 'buildingId', value: (row) => row.building_id },
  { key: 'baseFloorId', value: (row) => row.base_floor_id },
  {
    key: 'scheduleStartTime',
    value: (row) => row.schedule_start_time.slice(0, 5),
  },
  {
    key: 'scheduleEndTime',
    value: (row) => row.schedule_end_time.slice(0, 5),
  },
  { key: 'scheduleId', value: (row) => row.schedule_id },
  { key: 'userId', value: (row) => row.user_id },
]

function personnelAlreadyApplied(
  row: PersonnelRow,
  data: Record<string, unknown>,
): boolean {
  let checked = 0
  for (const field of PERSON_FIELDS) {
    if (!(field.key in data)) continue
    const requested = normalizeText(data[field.key])
    const current = normalizeText(field.value(row))
    if (field.key === 'email') {
      if (requested?.toLowerCase() !== current?.toLowerCase()) return false
    } else if (requested !== current) {
      return false
    }
    checked += 1
  }
  return checked > 0
}

async function accessAlreadyApplied(
  db: Executor,
  personId: string,
  access: NonNullable<ReturnType<typeof parseAccessPayload>>,
): Promise<boolean> {
  const requestedFloors = new Set(
    access.floorAccess.flatMap((group) =>
      group.floorIds.map((floorId) => `${group.mediaTypeId}:${floorId}`),
    ),
  )
  const requestedSpecials = new Set(
    access.specialAccess.flatMap((group) =>
      group.specialAccessIds.map(
        (specialId) => `${group.mediaTypeId}:${specialId}`,
      ),
    ),
  )
  const floors = await db.execute(sql`
    select media_type_id, floor_id from public.person_floor_access
    where person_id = ${personId}
  `)
  const specials = await db.execute(sql`
    select media_type_id, special_access_id from public.person_special_access
    where person_id = ${personId}
  `)
  const currentFloors = new Set(
    (floors.rows as { media_type_id: string; floor_id: string }[]).map(
      (row) => `${row.media_type_id}:${row.floor_id}`,
    ),
  )
  const currentSpecials = new Set(
    (
      specials.rows as { media_type_id: string; special_access_id: string }[]
    ).map((row) => `${row.media_type_id}:${row.special_access_id}`),
  )
  return (
    currentFloors.size === requestedFloors.size &&
    [...currentFloors].every((key) => requestedFloors.has(key)) &&
    currentSpecials.size === requestedSpecials.size &&
    [...currentSpecials].every((key) => requestedSpecials.has(key))
  )
}

const SIMILAR_PERSON_WARNING =
  'Ya existe una persona con datos similares; revisa si el alta ya fue aplicada.'

async function similarNameExists(
  db: Executor,
  firstName: string,
  lastName: string,
): Promise<boolean> {
  if (!normalizePersonName(firstName) || !normalizePersonName(lastName)) {
    return false
  }
  const conditions = [
    looseSearchCondition([sql`p.first_name`], firstName),
    looseSearchCondition([sql`p.last_name`], lastName),
  ].filter((condition): condition is NonNullable<typeof condition> =>
    Boolean(condition),
  )
  const result = await db.execute(sql`
    select p.first_name, p.last_name from public.personnel p
    where ${sql.join(conditions, sql` and `)}
    limit 100
  `)
  const rows = result.rows as { first_name: string; last_name: string }[]
  return rows.some((row) =>
    similarPersonNames(
      { firstName, lastName },
      { firstName: row.first_name, lastName: row.last_name },
    ),
  )
}

async function creationWarning(
  db: Executor,
  data: Record<string, unknown>,
): Promise<string | null> {
  const email = normalizeText(data.email)?.toLowerCase() ?? null
  if (email) {
    const result = await db.execute(sql`
      select 1 from public.personnel
      where lower(email) = ${email} limit 1
    `)
    if (result.rowCount && result.rowCount > 0) return SIMILAR_PERSON_WARNING
  }
  const matches = await similarNameExists(
    db,
    String(data.firstName ?? ''),
    String(data.lastName ?? ''),
  )
  return matches ? SIMILAR_PERSON_WARNING : null
}

async function replacementWarning(
  db: Executor,
  ticket: TicketRow,
): Promise<string | null> {
  if (!ticket.target_person_id) return null
  const oldMediaId = normalizeText(ticket.request_data.oldMediaId)
  if (!oldMediaId) return null
  const assignment = await activeAssignmentForMedia(db, oldMediaId)
  if (!assignment || assignment.person_id !== ticket.target_person_id) {
    return 'El medio solicitado ya no está asignado a la persona.'
  }
  const replacementMediaId = normalizeText(
    ticket.request_data.replacementMediaId,
  )
  if (!replacementMediaId) return null
  const replacement = await loadMediaRow(db, replacementMediaId)
  if (replacement.status !== 'available') {
    return 'El medio de reemplazo ya no está disponible; elige otro antes de resolver.'
  }
  return null
}

function blockTerminationWarnings(
  person: PersonnelRow,
  type: string,
): string[] {
  if (type === 'block' && person.administrative_status === 'blocked') {
    return ['La persona ya está bloqueada.']
  }
  if (
    (type === 'block' || type === 'termination') &&
    person.administrative_status === 'terminated'
  ) {
    return ['La persona ya está dada de baja.']
  }
  return []
}

async function modificationWarnings(
  db: Executor,
  ticket: TicketRow,
  person: PersonnelRow,
): Promise<string[]> {
  const access = parseAccessPayload(ticket.request_data)
  const hasBase = PERSON_FIELDS.some(
    (field) => field.key in ticket.request_data,
  )
  const baseApplied =
    !hasBase || personnelAlreadyApplied(person, ticket.request_data)
  const accessApplied =
    !access || (await accessAlreadyApplied(db, person.id, access))
  if ((hasBase || access) && baseApplied && accessApplied) {
    return [
      access && !hasBase
        ? 'Los accesos solicitados ya están aplicados en la persona.'
        : 'Los cambios solicitados ya están aplicados en la persona.',
    ]
  }
  return []
}

async function personWarnings(
  db: Executor,
  ticket: TicketRow,
): Promise<string[]> {
  if (!ticket.target_person_id) return []
  const person = await loadPersonnelRow(db, ticket.target_person_id)
  const warnings = blockTerminationWarnings(person, ticket.type)
  if (ticket.type === 'modification') {
    warnings.push(...(await modificationWarnings(db, ticket, person)))
  }
  if (
    (ticket.type === 'assignment' || ticket.type === 'replacement') &&
    person.administrative_status !== 'active'
  ) {
    warnings.push('La persona no está activa.')
  }
  return warnings
}

async function mediaWarnings(
  db: Executor,
  ticket: TicketRow,
): Promise<string[]> {
  if (ticket.type === 'replacement') {
    const warning = await replacementWarning(db, ticket)
    return warning ? [warning] : []
  }
  if (ticket.type === 'failure_report' && ticket.target_media_id) {
    const media = await loadMediaRow(db, ticket.target_media_id)
    if (media.status === 'retired') return ['El medio ya está dado de baja.']
    if (media.status !== 'assigned' && media.status !== 'delivered') {
      return [
        'El medio no está asignado a una persona activa; no se puede reponer.',
      ]
    }
  }
  return []
}

export async function ticketWarnings(
  db: Executor,
  ticket: TicketRow,
): Promise<string[]> {
  if (!ACTIVE_STATUSES.includes(ticket.status)) return []
  const creation =
    ticket.type === 'creation'
      ? await creationWarning(db, ticket.request_data)
      : null
  const people = await personWarnings(db, ticket)
  const media = await mediaWarnings(db, ticket)
  return [...(creation ? [creation] : []), ...people, ...media]
}
