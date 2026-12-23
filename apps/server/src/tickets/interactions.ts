import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp } from '../http/time.js'
import { notify, notifyScopeManagers } from '../notifications/emit.js'
import {
  canViewTicket,
  loadTicketRow,
  loadTicketTarget,
  requireTicketAccess,
  targetMatchesScope,
  type TicketRow,
} from './repository.js'
import { canAttendTicket, ticketModuleCapability } from './shared.js'

type CommentRow = {
  id: string
  ticket_id: string
  author_id: string
  body: string
  created_at: Date
}

export type CommentDto = {
  id: string
  ticketId: string
  authorId: string
  body: string
  createdAt: string
}

function toComment(row: CommentRow): CommentDto {
  return {
    id: row.id,
    ticketId: row.ticket_id,
    authorId: row.author_id,
    body: row.body,
    createdAt: toIsoTimestamp(row.created_at),
  }
}

async function ticketTarget(db: Executor, ticket: TicketRow) {
  if (ticket.type === 'creation') {
    return loadTicketTarget(db, ticket)
  }
  if (!ticket.target_person_id && !ticket.target_media_id) return null
  return loadTicketTarget(db, ticket)
}

async function notifyCounterpart(
  db: Executor,
  actor: Actor,
  ticket: TicketRow,
  eventType: string,
): Promise<void> {
  if (actor.id === ticket.requester_id) {
    const target = await ticketTarget(db, ticket)
    await notifyScopeManagers(db, {
      actorId: actor.id,
      capability: 'tickets.attend',
      requiredCapability: ticketModuleCapability(ticket.type),
      eventType,
      resourceType: 'ticket',
      resourceId: ticket.id,
      matches: (scope) => (target ? targetMatchesScope(scope, target) : false),
    })
    return
  }
  await notify(db, {
    userId: ticket.requester_id,
    eventType,
    ticketId: ticket.id,
  })
}

async function requireTicketForActor(
  db: Executor,
  actor: Actor,
  ticketId: string,
): Promise<TicketRow> {
  const ticket = await loadTicketRow(db, ticketId)
  if (ticket.requester_id === actor.id) return ticket
  if (!(await canViewTicket(db, actor, ticket))) {
    throw new AppError(404, 'not_found', 'Tiquet no encontrado')
  }
  if (!canAttendTicket(actor, ticket.type)) {
    throw new AppError(403, 'forbidden', 'No tienes permiso para esta acción')
  }
  await requireTicketAccess(db, actor, ticket, true)
  return ticket
}

export async function addComment(
  db: Database,
  actor: Actor,
  ticketId: string,
  body: string,
): Promise<CommentDto> {
  return db.transaction(async (tx) => {
    const ticket = await requireTicketForActor(tx, actor, ticketId)
    const result = await tx.execute(sql`
      insert into public.ticket_comments (ticket_id, author_id, body)
      values (${ticketId}, ${actor.id}, ${body})
      returning id, ticket_id, author_id, body, created_at
    `)
    const row = result.rows[0] as CommentRow
    await recordAudit(tx, {
      actorId: actor.id,
      entityType: 'ticket',
      entityId: ticketId,
      action: 'commented',
      data: { commentId: row.id },
      ticketId,
    })
    await notifyCounterpart(tx, actor, ticket, 'ticket.commented')
    return toComment(row)
  })
}
