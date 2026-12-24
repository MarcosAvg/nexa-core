import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import { loadScope, personnelInScope } from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import {
  loadAssignment,
  loadPersonForScope,
  recordMediaChange,
  toAssignmentDto,
  type AssignmentDto,
} from './assignments.js'
import {
  loadMediaRow,
  requireMediaType,
  toMediaDto,
  validateIdentifier,
  type MediaDto,
  type MediaRow,
} from './inventory.js'

type CreateInput = {
  mediaTypeId: string
  identifier?: string | null
  personId: string
}

type Assignee = Awaited<ReturnType<typeof loadPersonForScope>>

async function validateAssignee(
  tx: Executor,
  actor: Actor,
  personId: string,
): Promise<Assignee> {
  const scope = await loadScope(tx, actor)
  const person = await loadPersonForScope(tx, personId)
  const inScope = personnelInScope(scope, {
    buildingId: person.building_id,
    baseFloorId: person.base_floor_id,
    organizationalUnitId: person.organizational_unit_id,
  })
  if (!inScope) {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  if (person.administrative_status !== 'active') {
    throw new AppError(409, 'invalid_state', 'La persona no está activa')
  }
  return person
}

async function insertMedia(
  tx: Executor,
  actor: Actor,
  input: CreateInput,
): Promise<{ mediaId: string; media: MediaRow }> {
  const scope = await loadScope(tx, actor)
  const type = await requireMediaType(tx, scope, input.mediaTypeId)
  validateIdentifier(type.requiresIdentifier, input.identifier)
  const result = await tx.execute(sql`
    insert into public.access_media (media_type_id, identifier)
    values (${input.mediaTypeId}, ${input.identifier ?? null})
    returning id
  `)
  const mediaId = (result.rows[0] as { id: string }).id
  await recordAudit(tx, {
    actorId: actor.id,
    entityType: 'access_media',
    entityId: mediaId,
    action: 'created',
    data: input,
  })
  return { mediaId, media: await loadMediaRow(tx, mediaId) }
}

async function linkAssignment({
  tx,
  actor,
  input,
  media,
  person,
  ticketId,
}: {
  tx: Executor
  actor: Actor
  input: CreateInput
  media: MediaRow
  person: Assignee
  ticketId: string | null
}): Promise<AssignmentDto> {
  const created = await tx.execute(sql`
    insert into public.media_assignments (media_id, person_id, origin)
    values (${media.id}, ${input.personId}, 'assignment') returning id
  `)
  const assignmentId = (created.rows[0] as { id: string }).id
  await tx.execute(sql`
    update public.access_media set status = 'assigned'
    where id = ${media.id}
  `)
  await recordMediaChange(tx, {
    actor,
    media,
    person,
    actionType: 'assignment',
    payload: { assignmentId, personId: input.personId },
    auditEntityType: 'access_media',
    auditEntityId: media.id,
    auditAction: 'assigned',
    ticketId,
  })
  return toAssignmentDto(await loadAssignment(tx, assignmentId))
}

export async function createAndAssignMediaInTransaction(
  tx: Executor,
  actor: Actor,
  input: CreateInput,
  ticketId: string | null = null,
): Promise<{ media: MediaDto; assignment: AssignmentDto }> {
  const person = await validateAssignee(tx, actor, input.personId)
  const { mediaId, media } = await insertMedia(tx, actor, input)
  const assignment = await linkAssignment({
    tx,
    actor,
    input,
    media,
    person,
    ticketId,
  })
  return {
    media: toMediaDto(await loadMediaRow(tx, mediaId)),
    assignment,
  }
}

export async function createAndAssignMedia(
  db: Database,
  actor: Actor,
  input: CreateInput,
): Promise<{ media: MediaDto; assignment: AssignmentDto }> {
  try {
    return await db.transaction((tx) =>
      createAndAssignMediaInTransaction(tx, actor, input),
    )
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'identifier_taken',
        'Ya existe un medio con ese folio en este tipo',
      )
    }
    throw error
  }
}
