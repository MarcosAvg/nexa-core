import { sql, type SQL } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  personnelInScope,
  personnelScopeCondition,
  type Scope,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { valueIn } from '../db/filters.js'
import { fuzzySearchCondition } from '../db/search.js'
import { AppError } from '../http/errors.js'
import { offsetOf, pageResult, type PageResult } from '../http/pagination.js'
import { toIsoTimestamp } from '../http/time.js'
import { loadPersonnelRow, personScopeTarget } from '../personnel/repository.js'
import type {
  DirectoryContactCreateInput,
  DirectoryContactExportQuery,
  DirectoryContactListQuery,
} from './schemas.js'

export type DirectoryContactDto = {
  personId: string
  firstName: string
  lastName: string
  employeeNumber: string | null
  email: string | null
  phone: string | null
  organizationalUnitId: string
  organizationalUnitName: string
  buildingId: string
  buildingName: string
  baseFloorId: string
  baseFloorName: string
  createdAt: string
}

type DirectoryContactRow = {
  person_id: string
  first_name: string
  last_name: string
  employee_number: string | null
  email: string | null
  phone: string | null
  organizational_unit_id: string
  organizational_unit_name: string
  building_id: string
  building_name: string
  base_floor_id: string
  base_floor_name: string
  created_at: Date
}

const DIRECTORY_FROM = sql`
  from public.directory_contacts dc
  join public.personnel p on p.id = dc.person_id
  join public.organizational_units ou on ou.id = p.organizational_unit_id
  join public.buildings b on b.id = p.building_id
  join public.floors f on f.id = p.base_floor_id
`

const DIRECTORY_SELECT = sql`
  select
    dc.person_id,
    p.first_name,
    p.last_name,
    p.employee_number,
    p.email,
    p.phone,
    p.organizational_unit_id,
    ou.name as organizational_unit_name,
    p.building_id,
    b.name as building_name,
    p.base_floor_id,
    f.name as base_floor_name,
    dc.created_at
  ${DIRECTORY_FROM}
`

function toDto(row: DirectoryContactRow): DirectoryContactDto {
  return {
    personId: row.person_id,
    firstName: row.first_name,
    lastName: row.last_name,
    employeeNumber: row.employee_number,
    email: row.email,
    phone: row.phone,
    organizationalUnitId: row.organizational_unit_id,
    organizationalUnitName: row.organizational_unit_name,
    buildingId: row.building_id,
    buildingName: row.building_name,
    baseFloorId: row.base_floor_id,
    baseFloorName: row.base_floor_name,
    createdAt: toIsoTimestamp(row.created_at),
  }
}

function filterConditions(
  scope: Scope,
  query: DirectoryContactExportQuery,
): SQL[] {
  const conditions: SQL[] = [
    personnelScopeCondition(
      scope,
      sql`p.building_id`,
      sql`p.organizational_unit_id`,
    ),
  ]
  const search = query.search
    ? fuzzySearchCondition(
        [sql`p.first_name || ' ' || p.last_name`, sql`p.email`, sql`p.phone`],
        query.search,
      )
    : null
  if (search) conditions.push(search)
  if (query.organizationalUnitId?.length) {
    conditions.push(
      valueIn(sql`p.organizational_unit_id`, query.organizationalUnitId),
    )
  }
  if (query.buildingId?.length) {
    conditions.push(valueIn(sql`p.building_id`, query.buildingId))
  }
  return conditions
}

export async function loadFilteredDirectoryContacts(
  db: Database,
  actor: Actor,
  query: DirectoryContactExportQuery,
): Promise<DirectoryContactDto[]> {
  const scope = await loadScope(db, actor)
  const conditions = filterConditions(scope, query)
  const result = await db.execute(sql`
    ${DIRECTORY_SELECT}
    where ${sql.join(conditions, sql` and `)}
    order by p.last_name, p.first_name, p.id
  `)
  return (result.rows as DirectoryContactRow[]).map(toDto)
}

export async function listDirectoryContacts(
  db: Database,
  actor: Actor,
  query: DirectoryContactListQuery,
): Promise<PageResult<DirectoryContactDto>> {
  const items = await loadFilteredDirectoryContacts(db, actor, query)
  const start = offsetOf(query.page, query.pageSize)
  return pageResult(
    items.slice(start, start + query.pageSize),
    items.length,
    query,
  )
}

export async function listDirectoryContactEmails(
  db: Database,
  actor: Actor,
  query: DirectoryContactExportQuery,
): Promise<string[]> {
  const contacts = await loadFilteredDirectoryContacts(db, actor, query)
  const emails = new Set<string>()
  for (const contact of contacts) {
    const email = contact.email?.trim().toLowerCase()
    if (email) emails.add(email)
  }
  return [...emails].sort()
}

async function loadDirectoryContactDto(
  db: Executor,
  personId: string,
): Promise<DirectoryContactDto> {
  const result = await db.execute(sql`
    ${DIRECTORY_SELECT}
    where dc.person_id = ${personId}
    limit 1
  `)
  const row = result.rows[0] as DirectoryContactRow | undefined
  if (!row) {
    throw new AppError(404, 'not_found', 'Contacto no encontrado')
  }
  return toDto(row)
}

export async function addDirectoryContact(
  db: Database,
  actor: Actor,
  input: DirectoryContactCreateInput,
): Promise<DirectoryContactDto> {
  return db.transaction(async (tx) => {
    const scope = await loadScope(tx, actor)
    const person = await loadPersonnelRow(tx, input.personId)
    if (!personnelInScope(scope, personScopeTarget(person))) {
      throw new AppError(404, 'not_found', 'Persona no encontrada')
    }
    const inserted = await tx.execute(sql`
      insert into public.directory_contacts (person_id)
      values (${input.personId})
      on conflict (person_id) do nothing
      returning person_id
    `)
    if ((inserted.rowCount ?? 0) === 0) {
      throw new AppError(
        409,
        'already_in_directory',
        'La persona ya está en el directorio',
      )
    }
    await recordAudit(tx, {
      actorId: actor.id,
      entityType: 'directory_contact',
      entityId: input.personId,
      action: 'created',
    })
    return loadDirectoryContactDto(tx, input.personId)
  })
}

export async function removeDirectoryContact(
  db: Database,
  actor: Actor,
  personId: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    const scope = await loadScope(tx, actor)
    const person = await loadPersonnelRow(tx, personId)
    if (!personnelInScope(scope, personScopeTarget(person))) {
      throw new AppError(404, 'not_found', 'Contacto no encontrado')
    }
    const deleted = await tx.execute(sql`
      delete from public.directory_contacts
      where person_id = ${personId}
      returning person_id
    `)
    if ((deleted.rowCount ?? 0) === 0) {
      throw new AppError(404, 'not_found', 'Contacto no encontrado')
    }
    await recordAudit(tx, {
      actorId: actor.id,
      entityType: 'directory_contact',
      entityId: personId,
      action: 'deleted',
    })
  })
}
