import { sql, type SQL } from 'drizzle-orm'

import type { Database } from '../db/client.js'
import { resolveEntityLabels } from './entity-labels.js'
import { auditSearchCondition } from './search.js'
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
  actorName: string | null
  actorEmail: string | null
  entityType: string
  entityId: string
  entityLabel: string | null
  action: string
  data: Record<string, unknown>
  ticketId: string | null
  inventoryActionId: string | null
  createdAt: string
}

export type AuditFilters = Pagination & {
  entityType?: string[]
  entityId?: string
  actorId?: string[]
  action?: string[]
  hasTicket?: Array<'true' | 'false'>
  q?: string
  from?: string
  to?: string
}

export type AuditFilterOptionsDto = {
  actors: Array<{ id: string; fullName: string; email: string }>
  entityTypes: string[]
  actions: string[]
}

type AuditRow = {
  id: string
  actor_id: string
  actor_name: string | null
  actor_email: string | null
  entity_type: string
  entity_id: string
  action: string
  data: Record<string, unknown>
  ticket_id: string | null
  inventory_action_id: string | null
  created_at: Date
}

function inFilter(column: SQL, values: string[] | undefined): SQL | null {
  if (!values || values.length === 0) return null
  const list = sql.join(
    values.map((value) => sql`${value}`),
    sql`, `,
  )
  return sql`${column} in (${list})`
}

function baseFilters(where: AuditFilters): SQL[] {
  const conditions: SQL[] = [sql`true`]
  if (where.entityId) conditions.push(sql`a.entity_id = ${where.entityId}`)
  const lists = [
    inFilter(sql`a.entity_type`, where.entityType),
    inFilter(sql`a.actor_id`, where.actorId),
    inFilter(sql`a.action`, where.action),
  ]
  for (const condition of lists) {
    if (condition) conditions.push(condition)
  }
  return conditions
}

function extraFilters(where: AuditFilters): SQL[] {
  const conditions: SQL[] = []
  const tickets = where.hasTicket ?? []
  if (tickets.length === 1) {
    conditions.push(
      tickets[0] === 'true'
        ? sql`a.ticket_id is not null`
        : sql`a.ticket_id is null`,
    )
  }
  const search = where.q ? auditSearchCondition(where.q) : null
  if (search) conditions.push(search)
  if (where.from) {
    conditions.push(sql`a.created_at >= ${where.from}::timestamptz`)
  }
  if (where.to) conditions.push(sql`a.created_at <= ${where.to}::timestamptz`)
  return conditions
}

function auditFilters(where: AuditFilters): SQL {
  return sql.join([...baseFilters(where), ...extraFilters(where)], sql` and `)
}

function toAuditDto(
  row: AuditRow,
  entityLabels: Map<string, string>,
): AuditEventDto {
  return {
    id: Number(row.id),
    actorId: row.actor_id,
    actorName: row.actor_name,
    actorEmail: row.actor_email,
    entityType: row.entity_type,
    entityId: row.entity_id,
    entityLabel:
      entityLabels.get(`${row.entity_type}:${row.entity_id}`) ?? null,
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
    select a.id, a.actor_id, u.full_name as actor_name, u.email as actor_email,
      a.entity_type, a.entity_id, a.action, a.data, a.ticket_id,
      a.inventory_action_id, a.created_at
    from public.audit_events a
    left join public.users u on u.id = a.actor_id
    where ${where}
    order by a.created_at desc, a.id desc
    limit ${filters.pageSize} offset ${offsetOf(filters.page, filters.pageSize)}
  `)
  const count = await db.execute(sql`
    select count(*)::int as total
    from public.audit_events a
    left join public.users u on u.id = a.actor_id
    where ${where}
  `)
  const auditRows = rows.rows as AuditRow[]
  const [entityLabels, totalRow] = await Promise.all([
    resolveEntityLabels(db, auditRows),
    Promise.resolve(count.rows[0] as { total: number } | undefined),
  ])
  const total = totalRow?.total ?? 0
  return pageResult(
    auditRows.map((row) => toAuditDto(row, entityLabels)),
    total,
    filters,
  )
}

export async function listAuditFilterOptions(
  db: Database,
): Promise<AuditFilterOptionsDto> {
  const [actorsResult, typesResult, actionsResult] = await Promise.all([
    db.execute(sql`
      select u.id::text as id, u.full_name, u.email
      from public.users u
      where exists (
        select 1 from public.audit_events a where a.actor_id = u.id
      )
      order by u.full_name, u.email
    `),
    db.execute(sql`
      select distinct entity_type
      from public.audit_events
      order by entity_type
    `),
    db.execute(sql`
      select distinct action
      from public.audit_events
      order by action
    `),
  ])
  return {
    actors: (
      actorsResult.rows as Array<{
        id: string
        full_name: string | null
        email: string
      }>
    ).map((row) => ({
      id: row.id,
      fullName: row.full_name?.trim() || row.email,
      email: row.email,
    })),
    entityTypes: (typesResult.rows as Array<{ entity_type: string }>).map(
      (row) => row.entity_type,
    ),
    actions: (actionsResult.rows as Array<{ action: string }>).map(
      (row) => row.action,
    ),
  }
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
