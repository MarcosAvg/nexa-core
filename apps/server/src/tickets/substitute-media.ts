import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  mediaInScope,
  personnelInScope,
  type Scope,
} from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { loadMediaRow, type MediaRow } from '../media/inventory.js'
import { notifyScopeManagers } from '../notifications/emit.js'
import {
  loadPersonnelRow,
  personScopeTarget,
  type PersonnelRow,
} from '../personnel/repository.js'

export type ReplacementInput = {
  tx: Executor
  actor: Actor
  oldMediaId: string
  replacementMediaId: string
  ticketId: string
}

type ReplacementMedia = {
  scope: Scope
  oldMedia: MediaRow
  newMedia: MediaRow
}

async function loadReplacementMedia(
  tx: Executor,
  actor: Actor,
  oldMediaId: string,
  replacementMediaId: string,
): Promise<ReplacementMedia> {
  const scope = await loadScope(tx, actor)
  const oldMedia = await loadMediaRow(tx, oldMediaId)
  const newMedia = await loadMediaRow(tx, replacementMediaId)
  const canAccess =
    mediaInScope(scope, oldMedia.permission_nodes ?? []) &&
    mediaInScope(scope, newMedia.permission_nodes ?? [])
  if (!canAccess) throw new AppError(404, 'not_found', 'Medio no encontrado')
  if (oldMedia.status === 'retired') {
    throw new AppError(409, 'invalid_state', 'El medio ya está dado de baja')
  }
  if (newMedia.status !== 'available') {
    throw new AppError(
      409,
      'invalid_state',
      'El medio de reemplazo no está disponible',
    )
  }
  return { scope, oldMedia, newMedia }
}

async function activeAssignment(
  tx: Executor,
  mediaId: string,
): Promise<{ id: string; person_id: string } | null> {
  const result = await tx.execute(sql`
    select id, person_id from public.media_assignments
    where media_id = ${mediaId} and ended_at is null limit 1
  `)
  return (
    (result.rows[0] as { id: string; person_id: string } | undefined) ?? null
  )
}

async function scopedPerson(
  tx: Executor,
  scope: Scope,
  personId: string,
): Promise<PersonnelRow> {
  const person = await loadPersonnelRow(tx, personId)
  if (!personnelInScope(scope, personScopeTarget(person))) {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  return person
}

async function copyPermissions(
  tx: Executor,
  oldMediaId: string,
  replacementMediaId: string,
): Promise<void> {
  await tx.execute(
    sql`delete from public.media_access_permissions where media_id = ${replacementMediaId}`,
  )
  await tx.execute(sql`
    insert into public.media_access_permissions (media_id, location_node_id)
    select ${replacementMediaId}, location_node_id
    from public.media_access_permissions
    where media_id = ${oldMediaId}
  `)
}

async function createReplacementAssignment(
  tx: Executor,
  replacementMediaId: string,
  personId: string,
): Promise<string> {
  const created = await tx.execute(sql`
    insert into public.media_assignments (media_id, person_id)
    values (${replacementMediaId}, ${personId}) returning id
  `)
  await tx.execute(sql`
    update public.access_media set status = 'assigned'
    where id = ${replacementMediaId}
  `)
  return (created.rows[0] as { id: string }).id
}

type RecordReplacementInput = {
  tx: Executor
  actor: Actor
  oldMedia: MediaRow
  replacementMediaId: string
  ticketId: string
  person: PersonnelRow | null
  newAssignmentId: string | null
}

async function recordReplacement(input: RecordReplacementInput): Promise<void> {
  const payload = {
    oldMediaId: input.oldMedia.id,
    newAssignmentId: input.newAssignmentId,
    personId: input.person?.id ?? null,
  }
  const action = await input.tx.execute(sql`
    insert into public.inventory_actions (
      action_type, actor_id, target_media_id, ticket_id, payload
    ) values (
      'replacement', ${input.actor.id}, ${input.replacementMediaId},
      ${input.ticketId}, ${JSON.stringify(payload)}::jsonb
    ) returning id
  `)
  const actionId = (action.rows[0] as { id: string }).id
  await recordAudit(input.tx, {
    actorId: input.actor.id,
    entityType: 'access_media',
    entityId: input.replacementMediaId,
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
    resourceId: input.replacementMediaId,
    matches: (candidate) =>
      mediaInScope(candidate, input.oldMedia.permission_nodes ?? []) ||
      (input.person
        ? personnelInScope(candidate, personScopeTarget(input.person))
        : false),
  })
}

export async function substituteMedia(input: ReplacementInput): Promise<void> {
  const { tx, actor, oldMediaId, replacementMediaId, ticketId } = input
  if (oldMediaId === replacementMediaId) {
    throw new AppError(
      422,
      'invalid_replacement',
      'El medio de reemplazo debe ser distinto',
    )
  }
  const { scope, oldMedia } = await loadReplacementMedia(
    tx,
    actor,
    oldMediaId,
    replacementMediaId,
  )
  const active = await activeAssignment(tx, oldMediaId)
  const person = active ? await scopedPerson(tx, scope, active.person_id) : null
  await copyPermissions(tx, oldMediaId, replacementMediaId)
  if (active) {
    await tx.execute(sql`
      update public.media_assignments
      set ended_at = now(), end_reason = 'retired'
      where id = ${active.id}
    `)
  }
  await tx.execute(sql`
    update public.access_media set status = 'retired' where id = ${oldMediaId}
  `)
  const newAssignmentId =
    active && person
      ? await createReplacementAssignment(tx, replacementMediaId, person.id)
      : null
  await recordReplacement({
    tx,
    actor,
    oldMedia,
    replacementMediaId,
    ticketId,
    person,
    newAssignmentId,
  })
}
