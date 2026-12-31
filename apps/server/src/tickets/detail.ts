import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { toIsoTimestamp } from '../http/time.js'
import {
  loadTicketRow,
  requireTicketAccess,
  toTicketDto,
  type TicketDto,
  type TicketRow,
} from './repository.js'
import { attendingOwnerEligible } from './owner.js'
import { ticketWarnings } from './warnings.js'

type CommentDto = {
  id: string
  ticketId: string
  authorId: string
  body: string
  createdAt: string
}

type TicketTimelineEventDto = {
  id: number
  action: string
  actorId: string
  actorName: string
  entityType: string
  data: Record<string, unknown>
  createdAt: string
}

export type TicketDetailDto = TicketDto & {
  comments: CommentDto[]
  timeline: TicketTimelineEventDto[]
  warnings: string[]
  attendingOwnerEligible: boolean
}

export async function loadDetail(
  db: Executor,
  ticket: TicketRow,
): Promise<TicketDetailDto> {
  const comments = await db.execute(sql`
    select id, ticket_id, author_id, body, created_at
    from public.ticket_comments
    where ticket_id = ${ticket.id}
    order by created_at, id
  `)
  const warnings = await ticketWarnings(db, ticket)
  const timeline = await db.execute(sql`
    select ae.id, ae.action, ae.actor_id, u.full_name as actor_name,
      ae.entity_type, ae.data, ae.created_at
    from public.audit_events ae
    join public.users u on u.id = ae.actor_id
    where ae.ticket_id = ${ticket.id}
    order by ae.created_at, ae.id
  `)
  return {
    ...toTicketDto(ticket),
    comments: (
      comments.rows as {
        id: string
        ticket_id: string
        author_id: string
        body: string
        created_at: Date
      }[]
    ).map((row) => ({
      id: row.id,
      ticketId: row.ticket_id,
      authorId: row.author_id,
      body: row.body,
      createdAt: toIsoTimestamp(row.created_at),
    })),
    timeline: (
      timeline.rows as {
        id: string
        action: string
        actor_id: string
        actor_name: string
        entity_type: string
        data: Record<string, unknown>
        created_at: Date
      }[]
    ).map((row) => ({
      id: Number(row.id),
      action: row.action,
      actorId: row.actor_id,
      actorName: row.actor_name,
      entityType: row.entity_type,
      data: row.data,
      createdAt: toIsoTimestamp(row.created_at),
    })),
    warnings,
    attendingOwnerEligible: await attendingOwnerEligible(db, ticket),
  }
}

export async function getTicket(
  db: Database,
  actor: Actor,
  id: string,
): Promise<TicketDetailDto> {
  const ticket = await loadTicketRow(db, id)
  await requireTicketAccess(db, actor, ticket)
  return loadDetail(db, ticket)
}
