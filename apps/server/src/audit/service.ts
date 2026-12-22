import { sql, type SQL } from 'drizzle-orm'

import type { Database } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp } from '../http/time.js'
import {
  offsetOf,
  pageResult,
  type PageResult,
  type Pagination,
} from '../http/pagination.js'

export type AuditEventDto = {
  id: number
  actorId: string
  entityType: string
  entityId: string
  action: string
  data: Record<string, unknown>
  ticketId: string | null
  inventoryActionId: string | null
  createdAt: string
}

export type AuditFilters = Pagination & {
  entityType?: string
  entityId?: string
  actorId?: string
  from?: string
  to?: string
}

type AuditRow = {
  id: string
  actor_id: string
  entity_type: string
  entity_id: string
  action: string
  data: Record<string, unknown>
  ticket_id: string | null
  inventory_action_id: string | null
  created_at: Date
}

function auditFilters(where: AuditFilters): SQL {
  const conditions: SQL[] = [sql`true`]
  if (where.entityType) {
    conditions.push(sql`entity_type = ${where.entityType}`)
  }
  if (where.entityId) conditions.push(sql`entity_id = ${where.entityId}`)
  if (where.actorId) conditions.push(sql`actor_id = ${where.actorId}`)
  if (where.from) conditions.push(sql`created_at >= ${where.from}::timestamptz`)
  if (where.to) conditions.push(sql`created_at <= ${where.to}::timestamptz`)
  return sql.join(conditions, sql` and `)
}

function toAuditDto(row: AuditRow): AuditEventDto {
  return {
    id: Number(row.id),
    actorId: row.actor_id,
    entityType: row.entity_type,
    entityId: row.entity_id,
    action: row.action,
    data: row.data,
    ticketId: row.ticket_id,
    inventoryActionId: row.inventory_action_id,
    createdAt: toIsoTimestamp(row.created_at),
  }
}

export async function listAuditEvents(
  db: Database,
  filters: AuditFilters,
): Promise<PageResult<AuditEventDto>> {
  const where = auditFilters(filters)
  const rows = await db.execute(sql`
    select id, actor_id, entity_type, entity_id, action, data, ticket_id,
      inventory_action_id, created_at
    from public.audit_events
    where ${where}
    order by created_at desc, id desc
    limit ${filters.pageSize} offset ${offsetOf(filters.page, filters.pageSize)}
  `)
  const count = await db.execute(sql`
    select count(*)::int as total from public.audit_events where ${where}
  `)
  const total = (count.rows[0] as { total: number } | undefined)?.total ?? 0
  return pageResult((rows.rows as AuditRow[]).map(toAuditDto), total, filters)
}

export async function purgeAuditEvents(
  db: Database,
  actorId: string,
  cutoffAt: string,
): Promise<{ deletedCount: number }> {
  const cutoff = new Date(cutoffAt)
  if (cutoff.getTime() > Date.now()) {
    throw new AppError(
      422,
      'invalid_cutoff',
      'La fecha de corte no puede ser futura',
    )
  }
  const result = await db.execute(sql`
    select public.purge_audit_events(${cutoffAt}::timestamptz, ${actorId}) as deleted
  `)
  const row = result.rows[0] as { deleted: number } | undefined
  return { deletedCount: Number(row?.deleted ?? 0) }
}
