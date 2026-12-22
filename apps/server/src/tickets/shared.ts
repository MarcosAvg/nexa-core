import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Scope } from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { notify, notifyScopeManagers } from '../notifications/emit.js'
import type { TicketRow } from './repository.js'

export function auditTicket(input: {
  tx: Executor
  actor: Actor
  ticketId: string
  action: string
  data?: Record<string, unknown>
}) {
  return recordAudit(input.tx, {
    actorId: input.actor.id,
    entityType: 'ticket',
    entityId: input.ticketId,
    action: input.action,
    data: input.data,
    ticketId: input.ticketId,
  })
}

export async function notifyResolvers(input: {
  tx: Executor
  actor: Actor
  ticketId: string
  eventType: string
  matches: (scope: Scope) => boolean
}): Promise<void> {
  await notifyScopeManagers(input.tx, {
    actorId: input.actor.id,
    capability: 'tickets.attend',
    eventType: input.eventType,
    resourceType: 'ticket',
    resourceId: input.ticketId,
    matches: input.matches,
  })
}

export async function notifyRequester(
  tx: Executor,
  ticket: TicketRow,
  eventType: string,
): Promise<void> {
  await notify(tx, {
    userId: ticket.requester_id,
    eventType,
    ticketId: ticket.id,
  })
}
