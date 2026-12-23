import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  mediaInScope,
  personnelInScope,
  type Scope,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp, toIsoTimestampOrNull } from '../http/time.js'
import { notifyScopeManagers } from '../notifications/emit.js'
import {
  loadMediaRow,
  toMediaDto,
  type MediaDto,
  type MediaRow,
} from './inventory.js'

export type AssignmentDto = {
  id: string
  mediaId: string
  personId: string
  assignedAt: string
  programmedAt: string | null
  deliveredAt: string | null
  endedAt: string | null
  endReason: string | null
}

type AssignmentRow = {
  id: string
  media_id: string
  person_id: string
  assigned_at: Date
  programmed_at: Date | null
  delivered_at: Date | null
  ended_at: Date | null
  end_reason: string | null
}

type PersonRow = {
  id: string
  organizational_unit_id: string
  building_id: string
  base_floor_id: string
  administrative_status: string
}

export function toAssignmentDto(row: AssignmentRow): AssignmentDto {
  return {
    id: row.id,
    mediaId: row.media_id,
    personId: row.person_id,
    assignedAt: toIsoTimestamp(row.assigned_at),
    programmedAt: toIsoTimestampOrNull(row.programmed_at),
    deliveredAt: toIsoTimestampOrNull(row.delivered_at),
    endedAt: toIsoTimestampOrNull(row.ended_at),
    endReason: row.end_reason,
  }
}

function personTarget(person: PersonRow) {
  return {
    buildingId: person.building_id,
    baseFloorId: person.base_floor_id,
    organizationalUnitId: person.organizational_unit_id,
  }
}

export async function loadPersonForScope(
  db: Executor,
  id: string,
): Promise<PersonRow> {
  const result = await db.execute(sql`
    select id, organizational_unit_id, building_id,
      base_floor_id, administrative_status
    from public.personnel where id = ${id} limit 1
  `)
  const row = result.rows[0] as PersonRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Persona no encontrada')
  return row
}

export async function loadAssignment(
  db: Executor,
  id: string,
): Promise<AssignmentRow> {
  const result = await db.execute(sql`
    select id, media_id, person_id, assigned_at, programmed_at,
      delivered_at, ended_at, end_reason
    from public.media_assignments where id = ${id} limit 1
  `)
  const row = result.rows[0] as AssignmentRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Asignación no encontrada')
  return row
}

function mediaMatches(scope: Scope, media: MediaRow, person: PersonRow) {
  return (
    mediaInScope(scope, media.type_buildings ?? []) ||
    personnelInScope(scope, personTarget(person))
  )
}

export async function recordMediaChange(
  tx: Executor,
  input: {
    actor: Actor
    media: MediaRow
    person: PersonRow
    actionType: string
    payload: Record<string, unknown>
    auditEntityType: string
    auditEntityId: string
    auditAction: string
  },
): Promise<void> {
  const action = await tx.execute(sql`
    insert into public.inventory_actions (
      action_type, actor_id, target_media_id, payload
    ) values (
      ${input.actionType}, ${input.actor.id}, ${input.media.id},
      ${JSON.stringify(input.payload)}::jsonb
    ) returning id
  `)
  const actionId = (action.rows[0] as { id: string }).id
  await recordAudit(tx, {
    actorId: input.actor.id,
    entityType: input.auditEntityType,
    entityId: input.auditEntityId,
    action: input.auditAction,
    data: input.payload,
    inventoryActionId: actionId,
  })
  await notifyScopeManagers(tx, {
    actorId: input.actor.id,
    capability: 'media.manage',
    eventType: 'media.changed',
    resourceType: 'access_media',
    resourceId: input.media.id,
    matches: (scope) => mediaMatches(scope, input.media, input.person),
  })
}

export async function requireMediaForActor(
  db: Executor,
  actor: Actor,
  mediaId: string,
): Promise<{ scope: Scope; media: MediaRow }> {
  const scope = await loadScope(db, actor)
  const media = await loadMediaRow(db, mediaId)
  if (!mediaInScope(scope, media.type_buildings ?? [])) {
    throw new AppError(404, 'not_found', 'Medio no encontrado')
  }
  return { scope, media }
}

export async function assignMedia(
  db: Database,
  actor: Actor,
  mediaId: string,
  personId: string,
): Promise<AssignmentDto> {
  return db.transaction(async (tx) => {
    const { scope, media } = await requireMediaForActor(tx, actor, mediaId)
    const person = await loadPersonForScope(tx, personId)
    if (!personnelInScope(scope, personTarget(person))) {
      throw new AppError(404, 'not_found', 'Persona no encontrada')
    }
    if (media.status !== 'available') {
      throw new AppError(409, 'invalid_state', 'El medio no está disponible')
    }
    if (person.administrative_status !== 'active') {
      throw new AppError(409, 'invalid_state', 'La persona no está activa')
    }
    const created = await tx.execute(sql`
      insert into public.media_assignments (media_id, person_id)
      values (${mediaId}, ${personId}) returning id
    `)
    const assignmentId = (created.rows[0] as { id: string }).id
    await tx.execute(sql`
      update public.access_media set status = 'assigned' where id = ${mediaId}
    `)
    await recordMediaChange(tx, {
      actor,
      media,
      person,
      actionType: 'assignment',
      payload: { assignmentId, personId },
      auditEntityType: 'access_media',
      auditEntityId: mediaId,
      auditAction: 'assigned',
    })
    return toAssignmentDto(await loadAssignment(tx, assignmentId))
  })
}

async function closeAssignment(
  db: Database,
  actor: Actor,
  assignmentId: string,
  reason: 'returned' | 'retired',
): Promise<AssignmentDto> {
  return db.transaction(async (tx) => {
    const assignment = await loadAssignment(tx, assignmentId)
    const { media, scope } = await requireMediaForActor(
      tx,
      actor,
      assignment.media_id,
    )
    const person = await loadPersonForScope(tx, assignment.person_id)
    if (
      !personnelInScope(scope, personTarget(person)) ||
      !mediaInScope(scope, media.type_buildings ?? [])
    ) {
      throw new AppError(404, 'not_found', 'Asignación no encontrada')
    }
    if (assignment.ended_at) {
      throw new AppError(409, 'invalid_state', 'La asignación ya terminó')
    }
    await tx.execute(sql`
      update public.media_assignments
      set ended_at = now(), end_reason = ${reason}
      where id = ${assignmentId}
    `)
    await tx.execute(sql`
      update public.access_media
      set status = ${reason === 'returned' ? 'available' : 'retired'}
      where id = ${media.id}
    `)
    await recordMediaChange(tx, {
      actor,
      media,
      person,
      actionType: reason,
      payload: { assignmentId, reason },
      auditEntityType: 'media_assignment',
      auditEntityId: assignmentId,
      auditAction: reason,
    })
    return toAssignmentDto(await loadAssignment(tx, assignmentId))
  })
}

export function returnAssignment(
  db: Database,
  actor: Actor,
  assignmentId: string,
): Promise<AssignmentDto> {
  return closeAssignment(db, actor, assignmentId, 'returned')
}

export function retireAssignment(
  db: Database,
  actor: Actor,
  assignmentId: string,
): Promise<AssignmentDto> {
  return closeAssignment(db, actor, assignmentId, 'retired')
}

export async function retireMedia(
  db: Database,
  actor: Actor,
  mediaId: string,
): Promise<MediaDto> {
  return db.transaction(async (tx) => {
    const { media, scope } = await requireMediaForActor(tx, actor, mediaId)
    if (media.status === 'retired') {
      throw new AppError(409, 'invalid_state', 'El medio ya está dado de baja')
    }
    const active = await tx.execute(sql`
      select id, media_id, person_id, assigned_at, programmed_at,
        delivered_at, ended_at, end_reason
      from public.media_assignments
      where media_id = ${mediaId} and ended_at is null
      limit 1
    `)
    const assignment = active.rows[0] as AssignmentRow | undefined
    let person: PersonRow
    if (assignment) {
      await tx.execute(sql`
        update public.media_assignments
        set ended_at = now(), end_reason = 'retired'
        where id = ${assignment.id}
      `)
      person = await loadPersonForScope(tx, assignment.person_id)
      if (!personnelInScope(scope, personTarget(person))) {
        throw new AppError(404, 'not_found', 'Medio no encontrado')
      }
    } else {
      person = {
        id: media.id,
        organizational_unit_id: '',
        building_id: '',
        base_floor_id: '',
        administrative_status: 'active',
      }
    }
    await tx.execute(sql`
      update public.access_media set status = 'retired' where id = ${mediaId}
    `)
    await recordMediaChange(tx, {
      actor,
      media,
      person,
      actionType: 'retire',
      payload: { mediaId, assignmentId: assignment?.id ?? null },
      auditEntityType: 'access_media',
      auditEntityId: mediaId,
      auditAction: 'retired',
    })
    return toMediaDto(await loadMediaRow(tx, mediaId))
  })
}
