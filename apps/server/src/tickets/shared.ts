import { recordAudit } from '../audit/record.js'
import type { Capability } from '../authorization/capabilities.js'
import type { Actor } from '../auth/authorization.js'
import type { Scope } from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { notify, notifyScopeManagers } from '../notifications/emit.js'
import type { TicketDetailDto } from './detail.js'
import type { TicketRow } from './repository.js'

export function ticketModuleCapability(type: string): Capability {
  return type === 'failure_report' ||
    type === 'replacement' ||
    type === 'assignment'
    ? 'media.manage'
    : 'personnel.manage'
}

export function canAttendTicket(actor: Actor, type: string): boolean {
  return (
    actor.capabilities.includes('tickets.attend') &&
    actor.capabilities.includes(ticketModuleCapability(type))
  )
}

export function assertCanAttendTicket(actor: Actor, type: string): void {
  if (!canAttendTicket(actor, type)) {
    throw new AppError(403, 'forbidden', 'No tienes permiso para esta acción')
  }
}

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
  ticketType: string
  eventType: string
  matches: (scope: Scope) => boolean
}): Promise<void> {
  await notifyScopeManagers(input.tx, {
    actorId: input.actor.id,
    capability: 'tickets.attend',
    requiredCapability: ticketModuleCapability(input.ticketType),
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

export type ActionMode = 'direct' | 'ticket'

export function actionModeFor(
  actor: Actor,
  manageCapability: Capability,
): ActionMode {
  if (actor.capabilities.includes(manageCapability)) return 'direct'
  if (actor.capabilities.includes('tickets.create')) return 'ticket'
  throw new AppError(403, 'forbidden', 'No tienes permiso para esta acción')
}

export function directResult<T extends object>(
  data: T,
): T & { result: 'direct' } {
  return { ...data, result: 'direct' }
}

export type DuplicateTicket = {
  id: string
  status: string
  createdAt: string
}

export function ticketResult(
  ticket: TicketDetailDto,
  duplicates: DuplicateTicket[] = [],
): {
  result: 'ticket'
  ticket: TicketDetailDto
  duplicates: DuplicateTicket[]
} {
  return { result: 'ticket', ticket, duplicates }
}
