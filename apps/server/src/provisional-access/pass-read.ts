import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  personnelInScope,
  personnelScopeCondition,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp } from '../http/time.js'
import { loadPersonnelRow, personScopeTarget } from '../personnel/repository.js'

export type TemporaryPassDto = {
  id: string
  token: string
  personId: string
  personName: string
  personEmail: string | null
  employeeNumber: string | null
  organizationalUnitName: string
  buildingName: string
  mediaTypeId: string
  mediaTypeName: string
  reasonId: string
  reasonName: string
  createdById: string | null
  createdByName: string | null
  createdAt: string
}

type PassRow = {
  id: string
  token: string
  person_id: string
  person_name: string
  person_email: string | null
  employee_number: string | null
  organizational_unit_name: string
  building_name: string
  media_type_id: string
  media_type_name: string
  reason_id: string
  reason_name: string
  created_by: string | null
  created_by_name: string | null
  created_at: Date | string
}

const PASS_SELECT = sql`
  select
    t.id,
    t.token,
    t.person_id,
    p.first_name || ' ' || p.last_name as person_name,
    p.email as person_email,
    p.employee_number,
    ou.name as organizational_unit_name,
    b.name as building_name,
    t.media_type_id,
    mt.name as media_type_name,
    t.reason_id,
    r.name as reason_name,
    t.created_by,
    u.full_name as created_by_name,
    t.created_at
  from public.temporary_access_passes t
  join public.personnel p on p.id = t.person_id
  join public.organizational_units ou on ou.id = p.organizational_unit_id
  join public.buildings b on b.id = p.building_id
  join public.media_types mt on mt.id = t.media_type_id
  join public.provisional_access_reasons r on r.id = t.reason_id
  left join public.users u on u.id = t.created_by
`

function toPassDto(row: PassRow): TemporaryPassDto {
  return {
    id: row.id,
    token: row.token,
    personId: row.person_id,
    personName: row.person_name,
    personEmail: row.person_email,
    employeeNumber: row.employee_number,
    organizationalUnitName: row.organizational_unit_name,
    buildingName: row.building_name,
    mediaTypeId: row.media_type_id,
    mediaTypeName: row.media_type_name,
    reasonId: row.reason_id,
    reasonName: row.reason_name,
    createdById: row.created_by,
    createdByName: row.created_by_name,
    createdAt: toIsoTimestamp(row.created_at),
  }
}

export async function getPassDto(
  db: Executor,
  id: string,
): Promise<TemporaryPassDto> {
  const result = await db.execute(
    sql`${PASS_SELECT} where t.id = ${id} limit 1`,
  )
  const row = result.rows[0] as PassRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Pase temporal no encontrado')
  return toPassDto(row)
}

export async function listPasses(
  db: Database,
  actor: Actor,
): Promise<TemporaryPassDto[]> {
  const scope = await loadScope(db, actor)
  const result = await db.execute(sql`
    ${PASS_SELECT}
    where ${personnelScopeCondition(
      scope,
      sql`p.building_id`,
      sql`p.organizational_unit_id`,
    )}
    order by t.created_at desc, t.id
    limit 500
  `)
  return (result.rows as PassRow[]).map(toPassDto)
}

async function listPassesForPerson(
  db: Executor,
  personId: string,
): Promise<TemporaryPassDto[]> {
  const result = await db.execute(sql`
    ${PASS_SELECT}
    where t.person_id = ${personId}
    order by t.created_at desc, t.id
  `)
  return (result.rows as PassRow[]).map(toPassDto)
}

export type PassWithPersonRow = {
  id: string
  token: string
  person_id: string
  media_type_id: string
  reason_id: string
  organizational_unit_id: string
  administrative_status: string
}

export async function loadPassByToken(
  db: Executor,
  token: string,
): Promise<PassWithPersonRow | null> {
  const result = await db.execute(sql`
    select t.id, t.token, t.person_id, t.media_type_id, t.reason_id,
      p.organizational_unit_id, p.administrative_status
    from public.temporary_access_passes t
    join public.personnel p on p.id = t.person_id
    where t.token = ${token} limit 1
  `)
  return (result.rows[0] as PassWithPersonRow | undefined) ?? null
}

export type ScopedPassRow = PassWithPersonRow & {
  building_id: string
}

export async function loadScopedPass(
  db: Executor,
  id: string,
): Promise<ScopedPassRow | null> {
  const result = await db.execute(sql`
    select t.id, t.token, t.person_id, t.media_type_id, t.reason_id,
      p.organizational_unit_id, p.administrative_status, p.building_id
    from public.temporary_access_passes t
    join public.personnel p on p.id = t.person_id
    where t.id = ${id} limit 1
  `)
  return (result.rows[0] as ScopedPassRow | undefined) ?? null
}

export async function listPersonPasses(
  db: Database,
  actor: Actor,
  personId: string,
): Promise<TemporaryPassDto[]> {
  const scope = await loadScope(db, actor)
  const person = await loadPersonnelRow(db, personId)
  if (!personnelInScope(scope, personScopeTarget(person))) {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  return listPassesForPerson(db, personId)
}
