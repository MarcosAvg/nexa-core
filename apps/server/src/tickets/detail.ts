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

type CommentDto = {
  id: string
  ticketId: string
  authorId: string
  body: string
  createdAt: string
}

export type TicketDetailDto = TicketDto & {
  comments: CommentDto[]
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
