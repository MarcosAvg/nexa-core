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

type AttachmentDto = {
  id: string
  ticketId: string
  mimeType: string
  byteSize: number
  uploadedBy: string
  createdAt: string
}

export type TicketDetailDto = TicketDto & {
  comments: CommentDto[]
  attachments: AttachmentDto[]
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
  const attachments = await db.execute(sql`
    select id, ticket_id, mime_type, byte_size, uploaded_by, created_at
    from public.ticket_attachments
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
    attachments: (
      attachments.rows as {
        id: string
        ticket_id: string
        mime_type: string
        byte_size: string
        uploaded_by: string
        created_at: Date
      }[]
    ).map((row) => ({
      id: row.id,
      ticketId: row.ticket_id,
      mimeType: row.mime_type,
      byteSize: Number(row.byte_size),
      uploadedBy: row.uploaded_by,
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
