import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { personnelInScope } from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import { applyTicketResolution } from './actions.js'
import { findDuplicateTickets } from './duplicates.js'
import { loadDetail, type TicketDetailDto } from './detail.js'
import {
  loadTicketRow,
  requireTicketAccess,
  targetMatchesScope,
} from './repository.js'
import type { ResolveTicketInput, TicketCreateInput } from './schemas.js'
import { resolveTicketOutcome } from './outcomes.js'
import { prepareTicketForCreate } from './validation.js'
import {
  assertCanAttendTicket,
  auditTicket,
  notifyRequester,
  notifyResolvers,
  type DuplicateTicket,
} from './shared.js'

export { listTickets } from './repository.js'
export { getTicket } from './detail.js'
export { transitionTicket } from './transitions.js'

export async function createTicket(
  db: Database,
  actor: Actor,
  input: TicketCreateInput,
): Promise<{ ticket: TicketDetailDto; duplicates: DuplicateTicket[] }> {
  return db.transaction(async (tx) => {
    const { requestData, target, requestTarget } = await prepareTicketForCreate(
      {
        tx,
        actor,
        type: input.type,
        targetPersonId: input.targetPersonId,
        targetMediaId: input.targetMediaId,
        requestData: input.requestData,
      },
    )
    const duplicates = await findDuplicateTickets(tx, input, requestData)
    const created = await tx.execute(sql`
      insert into public.tickets (
        type, requester_id, target_person_id, target_media_id,
        description, request_data
      ) values (
        ${input.type}, ${actor.id}, ${input.targetPersonId ?? null},
        ${input.targetMediaId ?? null}, ${input.description ?? null},
        ${JSON.stringify(requestData)}::jsonb
      ) returning id
    `)
    const ticketId = (created.rows[0] as { id: string }).id
    await auditTicket({
      tx,
      actor,
      ticketId,
      action: 'created',
      data: { type: input.type },
    })
    await notifyResolvers({
      tx,
      actor,
      ticketId,
      ticketType: input.type,
      eventType: 'ticket.created',
      matches: (scope) => {
        if (requestTarget) return personnelInScope(scope, requestTarget)
        return target ? targetMatchesScope(scope, target) : false
      },
    })
    const ticket = await loadDetail(tx, await loadTicketRow(tx, ticketId))
    return { ticket, duplicates }
  })
}

async function resolveTicketInTransaction(
  tx: Executor,
  actor: Actor,
  id: string,
  input: ResolveTicketInput,
): Promise<TicketDetailDto> {
  await tx.execute(sql`
    select id from public.tickets where id = ${id} for update
  `)
  const ticket = await loadTicketRow(tx, id)
  const { target } = await requireTicketAccess(tx, actor, ticket, true)
  assertCanAttendTicket(actor, ticket.type)
  if (ticket.attending_by && ticket.attending_by !== actor.id) {
    throw new AppError(
      403,
      'forbidden',
      'El tiquet está en atención por otra cuenta',
    )
  }
  if (!['in_progress', 'paused'].includes(ticket.status)) {
    throw new AppError(409, 'invalid_transition', 'Transición no permitida')
  }
  const outcome = resolveTicketOutcome(ticket.type, input)
  const applied = await applyTicketResolution({
    tx,
    actor,
    ticket,
    target,
    input,
    outcome,
  })
  const resolutionData = input.note ? { ...applied, note: input.note } : applied
  await tx.execute(sql`
    update public.tickets
    set
      status = 'resolved',
      resolution_outcome = ${outcome},
      resolution_data = ${JSON.stringify(resolutionData)}::jsonb,
      pause_reason = null
    where id = ${id}
  `)
  await auditTicket({
    tx,
    actor,
    ticketId: id,
    action: 'resolved',
    data: { outcome, note: input.note ?? null },
  })
  await notifyRequester(tx, ticket, 'ticket.resolved')
  return loadDetail(tx, await loadTicketRow(tx, id))
}

export async function resolveTicket(
  db: Database,
  actor: Actor,
  id: string,
  input: ResolveTicketInput,
): Promise<TicketDetailDto> {
  try {
    return await db.transaction((tx) =>
      resolveTicketInTransaction(tx, actor, id, input),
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
