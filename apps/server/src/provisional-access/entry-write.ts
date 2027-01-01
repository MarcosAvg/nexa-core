import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import { loadScope, type Scope } from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import {
  entryInScope,
  requireReferenceMediaTypes,
  statusForPersonInBuilding,
} from './access.js'
import { getEntryDto, type ProvisionalEntryDto } from './entry-read.js'
import { requireActiveReason } from './reasons.js'
import type {
  ProvisionalAccessStatus,
  ProvisionalEntryCreateInput,
  ProvisionalEntryUpdateInput,
} from './schemas.js'

type EntryPersonRow = {
  id: string
  organizational_unit_id: string
  administrative_status: string
}

type ExistingEntryRow = {
  id: string
  person_id: string
  building_id: string
  organizational_unit_id: string
}

export async function requireEntryBuilding(
  db: Executor,
  scope: Scope,
  buildingId: string,
): Promise<void> {
  const result = await db.execute(
    sql`select id from public.buildings where id = ${buildingId} limit 1`,
  )
  if ((result.rowCount ?? 0) === 0) {
    throw new AppError(404, 'not_found', 'Edificio no encontrado')
  }
  const hasLocation = scope.locationNodeIds.size > 0
  if (
    !scope.hasGlobalScope &&
    hasLocation &&
    !scope.locationNodeIds.has(buildingId)
  ) {
    throw new AppError(404, 'not_found', 'Edificio no encontrado')
  }
}

async function requireEntryPerson(
  db: Executor,
  scope: Scope,
  personId: string,
): Promise<EntryPersonRow> {
  const result = await db.execute(sql`
    select id, organizational_unit_id, administrative_status
    from public.personnel where id = ${personId} limit 1
  `)
  const person = result.rows[0] as EntryPersonRow | undefined
  if (!person) throw new AppError(404, 'not_found', 'Persona no encontrada')
  const hasOrg = scope.organizationalUnitIds.size > 0
  if (
    !scope.hasGlobalScope &&
    hasOrg &&
    !scope.organizationalUnitIds.has(person.organizational_unit_id)
  ) {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  return person
}

export type InsertEntryInput = {
  personId: string
  buildingId: string
  mediaTypeId: string | null
  reasonId: string
  comments: string | null
  passId: string | null
  status: ProvisionalAccessStatus
}

export async function insertEntryRecord(
  tx: Executor,
  actor: Actor,
  input: InsertEntryInput,
): Promise<string> {
  const result = await tx.execute(sql`
    insert into public.provisional_access_entries (
      person_id, building_id, media_type_id, reason_id, comments,
      status_at_registration, temporary_access_pass_id, recorded_by
    ) values (
      ${input.personId},
      ${input.buildingId},
      ${input.mediaTypeId},
      ${input.reasonId},
      ${input.comments},
      ${input.status},
      ${input.passId},
      ${actor.id}
    ) returning id
  `)
  const id = (result.rows[0] as { id: string }).id
  await recordAudit(tx, {
    actorId: actor.id,
    entityType: 'provisional_access_entry',
    entityId: id,
    action: 'created',
    data: {
      personId: input.personId,
      buildingId: input.buildingId,
      mediaTypeId: input.mediaTypeId,
      reasonId: input.reasonId,
      statusAtRegistration: input.status,
      passId: input.passId,
    },
  })
  return id
}

export async function createEntry(
  db: Database,
  actor: Actor,
  input: ProvisionalEntryCreateInput,
): Promise<ProvisionalEntryDto> {
  return db.transaction(async (tx) => {
    const scope = await loadScope(tx, actor)
    await requireEntryBuilding(tx, scope, input.buildingId)
    const person = await requireEntryPerson(tx, scope, input.personId)
    if (person.administrative_status !== 'active') {
      throw new AppError(409, 'invalid_state', 'La persona no está activa')
    }
    await requireActiveReason(tx, input.reasonId)
    await requireReferenceMediaTypes(tx, input.buildingId)
    const status = await statusForPersonInBuilding(
      tx,
      input.personId,
      input.buildingId,
    )
    const id = await insertEntryRecord(tx, actor, {
      personId: input.personId,
      buildingId: input.buildingId,
      mediaTypeId: null,
      reasonId: input.reasonId,
      comments: input.comments ?? null,
      passId: null,
      status,
    })
    return getEntryDto(tx, id)
  })
}

async function requireExistingEntry(
  tx: Executor,
  scope: Scope,
  id: string,
): Promise<ExistingEntryRow> {
  const result = await tx.execute(sql`
    select e.id, e.person_id, e.building_id, p.organizational_unit_id
    from public.provisional_access_entries e
    join public.personnel p on p.id = e.person_id
    where e.id = ${id} limit 1
  `)
  const row = result.rows[0] as ExistingEntryRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Registro no encontrado')
  if (!entryInScope(scope, row.building_id, row.organizational_unit_id)) {
    throw new AppError(404, 'not_found', 'Registro no encontrado')
  }
  return row
}

export async function updateEntry(
  db: Database,
  actor: Actor,
  id: string,
  input: ProvisionalEntryUpdateInput,
): Promise<ProvisionalEntryDto> {
  return db.transaction(async (tx) => {
    const scope = await loadScope(tx, actor)
    await requireExistingEntry(tx, scope, id)
    if (input.reasonId !== undefined) {
      await requireActiveReason(tx, input.reasonId)
    }
    await tx.execute(sql`
      update public.provisional_access_entries
      set
        reason_id = coalesce(${input.reasonId ?? null}, reason_id),
        comments = case when ${input.comments === undefined} then comments else ${input.comments ?? null} end
      where id = ${id}
    `)
    await recordAudit(tx, {
      actorId: actor.id,
      entityType: 'provisional_access_entry',
      entityId: id,
      action: 'updated',
      data: input,
    })
    return getEntryDto(tx, id)
  })
}

export async function deleteEntry(
  db: Database,
  actor: Actor,
  id: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    const scope = await loadScope(tx, actor)
    await requireExistingEntry(tx, scope, id)
    await tx.execute(
      sql`delete from public.provisional_access_entries where id = ${id}`,
    )
    await recordAudit(tx, {
      actorId: actor.id,
      entityType: 'provisional_access_entry',
      entityId: id,
      action: 'deleted',
    })
  })
}
