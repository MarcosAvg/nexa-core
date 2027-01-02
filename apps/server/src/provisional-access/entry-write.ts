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
import {
  requireEntryBuilding,
  requireEntryFloor,
  requireEntryPerson,
  requireExternalUnit,
} from './entry-location.js'
import { getEntryDto, type ProvisionalEntryDto } from './entry-read.js'
import {
  applyEntryLocationUpdate,
  externalUpdateValues,
  type ExistingEntryRow,
} from './entry-update.js'
import { requireActiveReason } from './reasons.js'
import type {
  ProvisionalAccessStatus,
  ProvisionalEntryCreateInput,
  ProvisionalEntryExternalInput,
  ProvisionalEntryUpdateInput,
} from './schemas.js'

export type InsertEntryInput = {
  personId: string | null
  external: ProvisionalEntryExternalInput | null
  buildingId: string
  floorId: string | null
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
      person_id, external_first_name, external_last_name,
      external_employee_number, external_organizational_unit_id,
      building_id, floor_id, media_type_id, reason_id, comments,
      status_at_registration, temporary_access_pass_id, recorded_by
    ) values (
      ${input.personId},
      ${input.external?.firstName ?? null},
      ${input.external?.lastName ?? null},
      ${input.external?.employeeNumber ?? null},
      ${input.external?.organizationalUnitId ?? null},
      ${input.buildingId},
      ${input.floorId},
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
      external: input.external,
      buildingId: input.buildingId,
      floorId: input.floorId,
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
    await requireEntryFloor(tx, input.buildingId, input.floorId)
    await requireActiveReason(tx, input.reasonId)
    await requireReferenceMediaTypes(tx, input.buildingId)
    const external = input.external ?? null
    let status: ProvisionalAccessStatus = 'without_media'
    if (external) {
      await requireExternalUnit(tx, scope, external.organizationalUnitId)
    } else {
      const person = await requireEntryPerson(tx, scope, input.personId ?? '')
      if (person.administrative_status !== 'active') {
        throw new AppError(409, 'invalid_state', 'La persona no está activa')
      }
      status = await statusForPersonInBuilding(
        tx,
        input.personId ?? '',
        input.buildingId,
      )
    }
    const id = await insertEntryRecord(tx, actor, {
      personId: input.personId ?? null,
      external,
      buildingId: input.buildingId,
      floorId: input.floorId,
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
    select e.id, e.person_id, e.building_id, e.floor_id,
      coalesce(p.organizational_unit_id, e.external_organizational_unit_id)
        as organizational_unit_id,
      e.external_organizational_unit_id
    from public.provisional_access_entries e
    left join public.personnel p on p.id = e.person_id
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
    const entry = await requireExistingEntry(tx, scope, id)
    if (input.reasonId !== undefined) {
      await requireActiveReason(tx, input.reasonId)
    }
    const external = externalUpdateValues(entry, input.external)
    if (input.external) {
      await requireExternalUnit(tx, scope, input.external.organizationalUnitId)
    }
    const location = await applyEntryLocationUpdate(tx, scope, entry, input)
    await tx.execute(sql`
      update public.provisional_access_entries
      set
        reason_id = coalesce(${input.reasonId ?? null}, reason_id),
        comments = case when ${input.comments === undefined} then comments else ${input.comments ?? null} end,
        building_id = ${location.buildingId},
        floor_id = ${location.floorId},
        external_first_name = case when ${input.external === undefined} then external_first_name else ${external.firstName} end,
        external_last_name = case when ${input.external === undefined} then external_last_name else ${external.lastName} end,
        external_employee_number = case when ${input.external === undefined} then external_employee_number else ${external.employeeNumber} end,
        external_organizational_unit_id = case when ${input.external === undefined} then external_organizational_unit_id else ${external.organizationalUnitId} end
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
