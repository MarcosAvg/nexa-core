import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp } from '../http/time.js'
import type { FileStore } from '../files/store.js'
import { notify, notifyScopeManagers } from '../notifications/emit.js'
import { loadMediaRow } from '../media/inventory.js'
import { loadPersonnelRow } from '../personnel/repository.js'
import {
  canViewTicket,
  loadTicketRow,
  targetMatchesScope,
  type TicketRow,
  type TicketTarget,
} from './repository.js'
import type { AttachmentInput } from './schemas.js'

type CommentRow = {
  id: string
  ticket_id: string
  author_id: string
  body: string
  created_at: Date
}

type AttachmentRow = {
  id: string
  ticket_id: string
  file_path: string
  mime_type: string
  byte_size: string
  uploaded_by: string
  created_at: Date
}

export type CommentDto = {
  id: string
  ticketId: string
  authorId: string
  body: string
  createdAt: string
}

export type AttachmentDto = {
  id: string
  ticketId: string
  mimeType: string
  byteSize: number
  uploadedBy: string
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

function toAttachment(row: AttachmentRow): AttachmentDto {
  return {
    id: row.id,
    ticketId: row.ticket_id,
    mimeType: row.mime_type,
    byteSize: Number(row.byte_size),
    uploadedBy: row.uploaded_by,
    createdAt: toIsoTimestamp(row.created_at),
  }
}

async function ticketTarget(
  db: Executor,
  ticket: TicketRow,
): Promise<TicketTarget | null> {
  if (ticket.type === 'creation') return null
  if (ticket.target_person_id) {
    return {
      kind: 'person',
      row: await loadPersonnelRow(db, ticket.target_person_id),
    }
  }
  if (ticket.target_media_id) {
    return {
      kind: 'media',
      row: await loadMediaRow(db, ticket.target_media_id),
    }
  }
  return null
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
      eventType,
      resourceType: 'ticket',
      resourceId: ticket.id,
      matches: (scope) => {
        if (!target) return true
        return targetMatchesScope(scope, target)
      },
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
  if (!(await canViewTicket(db, actor, ticket))) {
    throw new AppError(404, 'not_found', 'Tiquete no encontrado')
  }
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

function extensionFor(fileName: string, mimeType: string): string {
  const fromName = fileName.includes('.')
    ? (fileName.split('.').pop() ?? '')
    : ''
  if (fromName.length > 0 && fromName.length <= 10) return fromName
  if (mimeType === 'application/pdf') return 'pdf'
  if (mimeType === 'image/png') return 'png'
  if (mimeType === 'image/jpeg') return 'jpg'
  return 'bin'
}

type AttachmentContext = {
  db: Database
  files: FileStore
  actor: Actor
  ticketId: string
  input: AttachmentInput
}

export async function addAttachment({
  db,
  files,
  actor,
  ticketId,
  input,
}: AttachmentContext): Promise<AttachmentDto> {
  const ticket = await requireTicketForActor(db, actor, ticketId)
  const buffer = Buffer.from(input.contentBase64, 'base64')
  if (buffer.length === 0) {
    throw new AppError(422, 'invalid_attachment', 'El archivo está vacío')
  }
  const stored = await files.put(
    'tickets',
    buffer,
    extensionFor(input.fileName, input.mimeType),
  )
  try {
    return await db.transaction(async (tx) => {
      const result = await tx.execute(sql`
        insert into public.ticket_attachments (
          ticket_id, file_path, mime_type, byte_size, uploaded_by
        ) values (
          ${ticketId}, ${stored.path}, ${input.mimeType},
          ${stored.byteSize}, ${actor.id}
        )
        returning id, ticket_id, file_path, mime_type, byte_size,
          uploaded_by, created_at
      `)
      const row = result.rows[0] as AttachmentRow
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'ticket',
        entityId: ticketId,
        action: 'attachment_added',
        data: {
          attachmentId: row.id,
          mimeType: input.mimeType,
          byteSize: stored.byteSize,
        },
        ticketId,
      })
      await notifyCounterpart(tx, actor, ticket, 'ticket.attachment_added')
      return toAttachment(row)
    })
  } catch (error) {
    await files.remove(stored.path)
    throw error
  }
}

export async function getAttachmentFile(
  db: Database,
  files: FileStore,
  actor: Actor,
  attachmentId: string,
): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
  const result = await db.execute(sql`
    select id, ticket_id, file_path, mime_type, byte_size, uploaded_by, created_at
    from public.ticket_attachments where id = ${attachmentId} limit 1
  `)
  const row = result.rows[0] as AttachmentRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Adjunto no encontrado')
  const ticket = await requireTicketForActor(db, actor, row.ticket_id)
  const fileName = row.file_path.split('/').pop() ?? `adjunto-${ticket.id}`
  return {
    buffer: await files.get(row.file_path),
    fileName,
    mimeType: row.mime_type,
  }
}
