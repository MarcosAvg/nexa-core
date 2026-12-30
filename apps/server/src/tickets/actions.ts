import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import { mediaInScope } from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { loadMediaRow } from '../media/inventory.js'
import {
  activeAssignmentForMedia,
  replaceMediaInTransaction,
} from '../media/replacement.js'
import { notifyScopeManagers } from '../notifications/emit.js'
import {
  createPersonnelRecord,
  updatePersonnelRecord,
} from '../personnel/actions.js'
import { replacePersonAccessInTransaction } from '../personnel/access-actions.js'
import {
  personnelCreateSchema,
  personnelUpdateSchema,
} from '../personnel/schemas.js'
import {
  blockPersonnelRecord,
  terminatePersonnelRecord,
} from '../personnel/status-actions.js'
import { parseAccessPayload, type ResolveTicketInput } from './schemas.js'
import type { TicketRow, TicketTarget } from './repository.js'
import { resolveAssignmentTicket } from './assignment-resolution.js'

type ResolutionContext = {
  tx: Executor
  actor: Actor
  ticket: TicketRow
  target: TicketTarget
  input: ResolveTicketInput
  outcome: string
}

async function recordMediaOutcome(input: {
  tx: Executor
  actor: Actor
  mediaId: string
  ticketId: string
  outcome: string
}): Promise<void> {
  const media = await loadMediaRow(input.tx, input.mediaId)
  const actionType = input.outcome === 'no_change' ? 'no_change' : 'repair'
  const action = await input.tx.execute(sql`
    insert into public.inventory_actions (
      action_type, actor_id, target_media_id, ticket_id, payload
    ) values (
      ${actionType}, ${input.actor.id}, ${input.mediaId}, ${input.ticketId},
      ${JSON.stringify({ outcome: input.outcome })}::jsonb
    ) returning id
  `)
  const actionId = (action.rows[0] as { id: string }).id
  await recordAudit(input.tx, {
    actorId: input.actor.id,
    entityType: 'access_media',
    entityId: input.mediaId,
    action: actionType,
    data: { outcome: input.outcome },
    ticketId: input.ticketId,
    inventoryActionId: actionId,
  })
  await notifyScopeManagers(input.tx, {
    actorId: input.actor.id,
    capability: 'media.manage',
    eventType: 'media.changed',
    resourceType: 'access_media',
    resourceId: input.mediaId,
    matches: (scope) => mediaInScope(scope, media.type_buildings ?? []),
  })
}

async function resolveCreation(
  tx: Executor,
  actor: Actor,
  ticket: TicketRow,
  input: ResolveTicketInput,
): Promise<Record<string, unknown>> {
  const data = personnelCreateSchema.parse(input.changes ?? ticket.request_data)
  const access = data.access ?? parseAccessPayload(ticket.request_data)
  const created = await createPersonnelRecord({
    tx,
    actor,
    data,
    ticketId: ticket.id,
  })
  if (access) {
    await replacePersonAccessInTransaction({
      tx,
      actor,
      id: created.id,
      input: access,
      ticketId: ticket.id,
    })
  }
  return { personId: created.id }
}

async function resolvePersonTicket(
  context: ResolutionContext,
): Promise<Record<string, unknown>> {
  const { tx, actor, ticket, target, input } = context
  if (target.kind !== 'person') {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  if (ticket.type === 'modification') {
    const parsed = personnelUpdateSchema.parse(
      input.changes ?? ticket.request_data,
    )
    const access =
      input.access ?? parsed.access ?? parseAccessPayload(ticket.request_data)
    const { access: _access, ...data } = parsed
    const hasData = Object.keys(data).length > 0
    if (hasData) {
      await updatePersonnelRecord({
        tx,
        actor,
        id: target.row.id,
        data,
        ticketId: ticket.id,
      })
    }
    if (access) {
      await replacePersonAccessInTransaction({
        tx,
        actor,
        id: target.row.id,
        input: access,
        ticketId: ticket.id,
      })
    }
    return {
      ...(hasData ? { changes: data } : {}),
      ...(access ? { access } : {}),
    }
  }
  if (ticket.type === 'block') {
    if (target.row.administrative_status === 'blocked') {
      return { alreadyApplied: true }
    }
    await blockPersonnelRecord({
      tx,
      actor,
      id: target.row.id,
      ticketId: ticket.id,
    })
    return {}
  }
  return resolveTerminationTicket(context)
}

async function resolveTerminationTicket(
  context: ResolutionContext,
): Promise<Record<string, unknown>> {
  const { tx, actor, ticket, target, input } = context
  if (target.kind !== 'person') {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  if (!input.mediaAction) {
    throw new AppError(
      422,
      'media_action_required',
      'Indica el destino de los medios',
    )
  }
  if (target.row.administrative_status === 'terminated') {
    return { alreadyApplied: true, mediaAction: input.mediaAction }
  }
  await terminatePersonnelRecord({
    tx,
    actor,
    id: target.row.id,
    mediaAction: input.mediaAction,
    ticketId: ticket.id,
  })
  return { mediaAction: input.mediaAction }
}

async function replacementTarget(context: ResolutionContext): Promise<{
  personId: string
  oldMediaId: string
}> {
  const { tx, target, input } = context
  if (target.kind === 'person') {
    if (!input.oldMediaId) {
      throw new AppError(422, 'old_media_required', 'Indica el medio a reponer')
    }
    return { personId: target.row.id, oldMediaId: input.oldMediaId }
  }
  if (target.kind !== 'media') {
    throw new AppError(404, 'not_found', 'Medio no encontrado')
  }
  const assignment = await activeAssignmentForMedia(tx, target.row.id)
  if (!assignment) {
    throw new AppError(
      409,
      'invalid_state',
      'El medio no está asignado a una persona',
    )
  }
  return { personId: assignment.person_id, oldMediaId: target.row.id }
}

function assertRequestedOldMedia(
  requested: Record<string, unknown>,
  oldMediaId: string,
): void {
  if (
    typeof requested.oldMediaId === 'string' &&
    requested.oldMediaId !== oldMediaId
  ) {
    throw new AppError(
      422,
      'invalid_replacement',
      'El medio a reponer no coincide con la solicitud',
    )
  }
}

function assertRequestedNewMedia(
  requested: Record<string, unknown>,
  replacementMediaId: string | undefined,
): void {
  if (
    typeof requested.replacementMediaId === 'string' &&
    requested.replacementMediaId !== replacementMediaId
  ) {
    throw new AppError(
      422,
      'invalid_replacement',
      'El medio de reemplazo no coincide con la solicitud',
    )
  }
}

function assertRequestedAction(
  requested: Record<string, unknown>,
  oldMediaAction: 'return' | 'retire' | undefined,
): void {
  const action = requested.oldMediaAction
  if (action !== 'return' && action !== 'retire') return
  if (action !== (oldMediaAction ?? 'retire')) {
    throw new AppError(
      422,
      'invalid_replacement',
      'El destino del medio anterior no coincide con la solicitud',
    )
  }
}

function assertRequestedReplacement(
  ticket: TicketRow,
  input: ResolveTicketInput,
  oldMediaId: string,
): void {
  if (ticket.type !== 'replacement') return
  assertRequestedOldMedia(ticket.request_data, oldMediaId)
  assertRequestedNewMedia(ticket.request_data, input.replacementMediaId)
  assertRequestedAction(ticket.request_data, input.oldMediaAction)
}

async function resolveMediaTicket(
  context: ResolutionContext,
): Promise<Record<string, unknown>> {
  const { tx, actor, ticket, target, input } = context
  if (ticket.type === 'replacement' || input.replacementMediaId) {
    if (!input.replacementMediaId) {
      throw new AppError(
        422,
        'replacement_required',
        'Indica el medio de reemplazo',
      )
    }
    const replacement = await replacementTarget(context)
    assertRequestedReplacement(ticket, input, replacement.oldMediaId)
    const oldMediaAction = input.oldMediaAction ?? 'retire'
    await replaceMediaInTransaction({
      tx,
      actor,
      personId: replacement.personId,
      oldMediaId: replacement.oldMediaId,
      replacementMediaId: input.replacementMediaId,
      oldMediaAction,
      ticketId: ticket.id,
    })
    return {
      personId: replacement.personId,
      oldMediaId: replacement.oldMediaId,
      replacementMediaId: input.replacementMediaId,
      oldMediaAction,
    }
  }
  if (target.kind !== 'media') {
    throw new AppError(404, 'not_found', 'Medio no encontrado')
  }
  await recordMediaOutcome({
    tx,
    actor,
    mediaId: target.row.id,
    ticketId: ticket.id,
    outcome: context.outcome,
  })
  return { mediaId: target.row.id }
}

export async function applyTicketResolution(
  context: ResolutionContext,
): Promise<Record<string, unknown>> {
  if (context.ticket.type === 'creation') {
    return resolveCreation(
      context.tx,
      context.actor,
      context.ticket,
      context.input,
    )
  }
  if (context.ticket.type === 'assignment') {
    return resolveAssignmentTicket(context)
  }
  if (['modification', 'block', 'termination'].includes(context.ticket.type)) {
    return resolvePersonTicket(context)
  }
  return resolveMediaTicket(context)
}
