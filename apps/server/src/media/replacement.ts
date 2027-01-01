import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  mediaInScope,
  personnelInScope,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { revokePassesForMediaType } from '../provisional-access/passes.js'
import { AppError } from '../http/errors.js'
import { notifyScopeManagers } from '../notifications/emit.js'
import { loadPersonnelRow, personScopeTarget } from '../personnel/repository.js'
import { loadMediaRow, mediaAssigneeScope, type MediaRow } from './inventory.js'

type OldMediaAction = 'return' | 'retire'

export type ReplacementMediaInput = {
  oldMediaId: string
  replacementMediaId: string
  oldMediaAction: OldMediaAction
}

type ReplacementTransactionInput = ReplacementMediaInput & {
  tx: Executor
  actor: Actor
  personId: string
  ticketId: string | null
}

export type ReplacementResult = {
  oldAssignmentId: string
  newAssignmentId: string
}

type ActiveAssignment = { id: string; person_id: string }

export async function activeAssignmentForMedia(
  tx: Executor,
  mediaId: string,
): Promise<ActiveAssignment | null> {
  const result = await tx.execute(sql`
    select id, person_id from public.media_assignments
    where media_id = ${mediaId} and ended_at is null limit 1
  `)
  return (result.rows[0] as ActiveAssignment | undefined) ?? null
}

type ValidatedReplacement = {
  oldMedia: MediaRow
  newMedia: MediaRow
  person: Awaited<ReturnType<typeof loadPersonnelRow>>
  assignment: ActiveAssignment
}

function validateMediaPair(oldMedia: MediaRow, newMedia: MediaRow): void {
  if (oldMedia.status === 'retired') {
    throw new AppError(409, 'invalid_state', 'El medio ya está dado de baja')
  }
  if (oldMedia.media_type_id !== newMedia.media_type_id) {
    throw new AppError(
      422,
      'invalid_replacement',
      'El medio de reemplazo debe ser del mismo tipo',
    )
  }
  if (newMedia.status !== 'available') {
    throw new AppError(
      409,
      'invalid_state',
      'El medio de reemplazo no está disponible',
    )
  }
}

async function loadReplacementTarget(input: {
  tx: Executor
  actor: Actor
  personId: string
  oldMediaId: string
}) {
  const { tx, actor, personId, oldMediaId } = input
  const scope = await loadScope(tx, actor)
  const person = await loadPersonnelRow(tx, personId)
  if (!personnelInScope(scope, personScopeTarget(person))) {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  if (person.administrative_status !== 'active') {
    throw new AppError(409, 'invalid_state', 'La persona no está activa')
  }
  const oldMedia = await loadMediaRow(tx, oldMediaId)
  const canAccess = mediaInScope(
    scope,
    oldMedia.type_buildings ?? [],
    mediaAssigneeScope(oldMedia),
  )
  if (!canAccess) throw new AppError(404, 'not_found', 'Medio no encontrado')
  if (oldMedia.status === 'retired') {
    throw new AppError(409, 'invalid_state', 'El medio ya está dado de baja')
  }
  const assignment = await activeAssignmentForMedia(tx, oldMediaId)
  if (!assignment || assignment.person_id !== personId) {
    throw new AppError(
      409,
      'invalid_state',
      'El medio no está asignado a la persona',
    )
  }
  return { scope, person, oldMedia, assignment }
}

async function validateReplacement(
  input: ReplacementTransactionInput,
): Promise<ValidatedReplacement> {
  const { tx, oldMediaId, replacementMediaId } = input
  if (oldMediaId === replacementMediaId) {
    throw new AppError(
      422,
      'invalid_replacement',
      'El medio de reemplazo debe ser distinto',
    )
  }
  const target = await loadReplacementTarget(input)
  const newMedia = await loadMediaRow(tx, replacementMediaId)
  const canAccess = mediaInScope(
    target.scope,
    newMedia.type_buildings ?? [],
    mediaAssigneeScope(newMedia),
  )
  if (!canAccess) throw new AppError(404, 'not_found', 'Medio no encontrado')
  validateMediaPair(target.oldMedia, newMedia)
  return {
    oldMedia: target.oldMedia,
    newMedia,
    person: target.person,
    assignment: target.assignment,
  }
}

export async function assertValidReplacementRequest(input: {
  tx: Executor
  actor: Actor
  personId: string
  oldMediaId: string
}): Promise<void> {
  await loadReplacementTarget(input)
}

type RecordReplacementInput = {
  tx: Executor
  actor: Actor
  oldMedia: MediaRow
  newMedia: MediaRow
  person: Awaited<ReturnType<typeof loadPersonnelRow>>
  oldAssignmentId: string
  newAssignmentId: string
  oldMediaAction: OldMediaAction
  ticketId: string | null
}

async function recordReplacement(input: RecordReplacementInput): Promise<void> {
  const payload = {
    oldMediaId: input.oldMedia.id,
    oldAssignmentId: input.oldAssignmentId,
    oldMediaAction: input.oldMediaAction,
    newMediaId: input.newMedia.id,
    newAssignmentId: input.newAssignmentId,
    personId: input.person.id,
  }
  const action = await input.tx.execute(sql`
    insert into public.inventory_actions (
      action_type, actor_id, target_media_id, ticket_id, payload
    ) values (
      'replacement', ${input.actor.id}, ${input.newMedia.id},
      ${input.ticketId}, ${JSON.stringify(payload)}::jsonb
    ) returning id
  `)
  const actionId = (action.rows[0] as { id: string }).id
  await recordAudit(input.tx, {
    actorId: input.actor.id,
    entityType: 'access_media',
    entityId: input.newMedia.id,
    action: 'replacement',
    data: payload,
    ticketId: input.ticketId,
    inventoryActionId: actionId,
  })
  await notifyScopeManagers(input.tx, {
    actorId: input.actor.id,
    capability: 'media.manage',
    eventType: 'media.changed',
    resourceType: 'access_media',
    resourceId: input.newMedia.id,
    matches: (candidate) =>
      mediaInScope(
        candidate,
        input.newMedia.type_buildings ?? [],
        mediaAssigneeScope(input.newMedia),
      ) || personnelInScope(candidate, personScopeTarget(input.person)),
  })
}

export async function assertValidReplacement(
  input: ReplacementTransactionInput,
): Promise<void> {
  await validateReplacement(input)
}

export async function replaceMediaInTransaction(
  input: ReplacementTransactionInput,
): Promise<ReplacementResult> {
  const validated = await validateReplacement(input)
  const { tx, oldMediaAction } = input
  const oldReason = oldMediaAction === 'return' ? 'returned' : 'retired'
  const oldStatus = oldMediaAction === 'return' ? 'available' : 'retired'
  await tx.execute(sql`
    update public.media_assignments
    set ended_at = now(), end_reason = ${oldReason}
    where id = ${validated.assignment.id}
  `)
  await tx.execute(sql`
    update public.access_media set status = ${oldStatus}
    where id = ${validated.oldMedia.id}
  `)
  const created = await tx.execute(sql`
    insert into public.media_assignments (media_id, person_id, origin)
    values (${validated.newMedia.id}, ${validated.person.id}, 'replacement')
    returning id
  `)
  const newAssignmentId = (created.rows[0] as { id: string }).id
  await tx.execute(sql`
    update public.access_media set status = 'assigned'
    where id = ${validated.newMedia.id}
  `)
  await revokePassesForMediaType(
    tx,
    input.actor.id,
    validated.person.id,
    validated.newMedia.media_type_id,
  )
  await recordReplacement({
    tx,
    actor: input.actor,
    oldMedia: validated.oldMedia,
    newMedia: validated.newMedia,
    person: validated.person,
    oldAssignmentId: validated.assignment.id,
    newAssignmentId,
    oldMediaAction,
    ticketId: input.ticketId,
  })
  return { oldAssignmentId: validated.assignment.id, newAssignmentId }
}

export async function replacePersonMedia(
  db: Database,
  actor: Actor,
  personId: string,
  input: ReplacementMediaInput,
): Promise<ReplacementResult> {
  return db.transaction((tx) =>
    replaceMediaInTransaction({
      tx,
      actor,
      personId,
      oldMediaId: input.oldMediaId,
      replacementMediaId: input.replacementMediaId,
      oldMediaAction: input.oldMediaAction,
      ticketId: null,
    }),
  )
}
