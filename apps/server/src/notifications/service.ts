import { sql } from 'drizzle-orm'

import type { Database } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp, toIsoTimestampOrNull } from '../http/time.js'
import { offsetOf, pageResult, type PageResult } from '../http/pagination.js'

export type NotificationDto = {
  id: string
  eventType: string
  resourceType: string | null
  resourceId: string | null
  ticketId: string | null
  readAt: string | null
  createdAt: string
}

type NotificationRow = {
  id: string
  event_type: string
  resource_type: string | null
  resource_id: string | null
  ticket_id: string | null
  read_at: Date | null
  created_at: Date
}

type ListQuery = {
  page: number
  pageSize: number
  unread?: boolean
}

function toDto(row: NotificationRow): NotificationDto {
  return {
    id: row.id,
    eventType: row.event_type,
    resourceType: row.resource_type,
    resourceId: row.resource_id,
    ticketId: row.ticket_id,
    readAt: toIsoTimestampOrNull(row.read_at),
    createdAt: toIsoTimestamp(row.created_at),
  }
}

export async function listNotifications(
  db: Database,
  userId: string,
  query: ListQuery,
): Promise<PageResult<NotificationDto> & { unreadCount: number }> {
  const where = query.unread
    ? sql`user_id = ${userId} and read_at is null`
    : sql`user_id = ${userId}`
  const rows = await db.execute(sql`
    select id, event_type, resource_type, resource_id, ticket_id, read_at, created_at
    from public.notifications
    where ${where}
    order by created_at desc, id desc
    limit ${query.pageSize} offset ${offsetOf(query.page, query.pageSize)}
  `)
  const count = await db.execute(sql`
    select
      count(*)::int as total,
      count(*) filter (where read_at is null)::int as unread
    from public.notifications where ${where}
  `)
  const summary = count.rows[0] as { total: number; unread: number } | undefined
  return {
    ...pageResult(
      (rows.rows as NotificationRow[]).map(toDto),
      summary?.total ?? 0,
      query,
    ),
    unreadCount: summary?.unread ?? 0,
  }
}

export async function markNotificationRead(
  db: Database,
  userId: string,
  id: string,
): Promise<NotificationDto> {
  const result = await db.execute(sql`
    update public.notifications
    set read_at = coalesce(read_at, now())
    where id = ${id} and user_id = ${userId}
    returning id, event_type, resource_type, resource_id, ticket_id, read_at, created_at
  `)
  const row = result.rows[0] as NotificationRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Notificación no encontrada')
  return toDto(row)
}

export async function markAllNotificationsRead(
  db: Database,
  userId: string,
): Promise<{ updated: number }> {
  const result = await db.execute(sql`
    update public.notifications
    set read_at = now()
    where user_id = ${userId} and read_at is null
    returning id
  `)
  return { updated: result.rowCount ?? 0 }
}

export async function deleteNotification(
  db: Database,
  userId: string,
  id: string,
): Promise<void> {
  const result = await db.execute(sql`
    delete from public.notifications
    where id = ${id} and user_id = ${userId}
    returning id
  `)
  if (result.rowCount === 0) {
    throw new AppError(404, 'not_found', 'Notificación no encontrada')
  }
}

export async function deleteAllNotifications(
  db: Database,
  userId: string,
): Promise<{ deleted: number }> {
  const result = await db.execute(sql`
    delete from public.notifications
    where user_id = ${userId}
    returning id
  `)
  return { deleted: result.rowCount ?? 0 }
}

export async function countUnreadNotifications(
  db: Database,
  userId: string,
): Promise<number> {
  const result = await db.execute(sql`
    select count(*)::int as unread
    from public.notifications
    where user_id = ${userId} and read_at is null
  `)
  const row = result.rows[0] as { unread: number } | undefined
  return row?.unread ?? 0
}
