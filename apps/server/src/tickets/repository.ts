import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  mediaInScope,
  mediaScopeCondition,
  personnelInScope,
  personnelScopeCondition,
  type Scope,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { valueIn } from '../db/filters.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp } from '../http/time.js'
import { offsetOf, pageResult, type PageResult } from '../http/pagination.js'
import {
  loadMediaRow,
  mediaAssigneeScope,
  type MediaRow,
} from '../media/inventory.js'
import {
  loadPersonnelRow,
  personScopeTarget,
  type PersonnelRow,
} from '../personnel/repository.js'
import { personnelCreateSchema } from '../personnel/schemas.js'
import { pushTicketTargetFilters, ticketSearchCondition } from './filters.js'
import type { TicketListQuery } from './schemas.js'

export type TicketRow = {
  id: string
  type: string
  status: string
  requester_id: string
  requester_name: string
  target_name: string | null
  target_person_id: string | null
  target_media_id: string | null
  description: string | null
  request_data: Record<string, unknown>
  resolution_data: Record<string, unknown>
  attending_by: string | null
  attending_by_name: string | null
  resolution_outcome: string | null
  pause_reason: string | null
  rejection_reason: string | null
  created_at: Date
  updated_at: Date
}

export type TicketDto = {
  id: string
  type: string
  status: string
  requesterId: string
  requesterName: string
  targetName: string | null
  targetPersonId: string | null
  targetMediaId: string | null
  description: string | null
  requestData: Record<string, unknown>
  resolutionData: Record<string, unknown>
  attendingById: string | null
  attendingByName: string | null
  resolutionOutcome: string | null
  pauseReason: string | null
  rejectionReason: string | null
  createdAt: string
  updatedAt: string
}

const TICKET_SELECT = sql`
  select
    t.id, t.type, t.status, t.requester_id, t.target_person_id,
    t.target_media_id, t.description, t.request_data, t.resolution_data,
    t.attending_by, t.resolution_outcome,
    t.pause_reason, t.rejection_reason, t.created_at, t.updated_at,
    u.full_name as requester_name,
    au.full_name as attending_by_name,
    case
      when p.id is not null then p.first_name || ' ' || p.last_name
      when m.id is not null then coalesce(m.identifier, mt.name)
      else null
    end as target_name
  from public.tickets t
  join public.users u on u.id = t.requester_id
  left join public.users au on au.id = t.attending_by
  left join public.personnel p on p.id = t.target_person_id
  left join public.access_media m on m.id = t.target_media_id
  left join public.media_types mt on mt.id = m.media_type_id
`

export function toTicketDto(row: TicketRow): TicketDto {
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    requesterId: row.requester_id,
    requesterName: row.requester_name,
    targetName: row.target_name,
    targetPersonId: row.target_person_id,
    targetMediaId: row.target_media_id,
    description: row.description,
    requestData: row.request_data,
    resolutionData: row.resolution_data,
    attendingById: row.attending_by,
    attendingByName: row.attending_by_name,
    resolutionOutcome: row.resolution_outcome,
    pauseReason: row.pause_reason,
    rejectionReason: row.rejection_reason,
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
  }
}

export async function loadTicketRow(
  db: Executor,
  id: string,
): Promise<TicketRow> {
  const result = await db.execute(
    sql`${TICKET_SELECT} where t.id = ${id} limit 1`,
  )
  const row = result.rows[0] as TicketRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Tiquet no encontrado')
  return row
}

type CreationScopeTarget = {
  buildingId: string
  baseFloorId: string
  organizationalUnitId: string
}

function creationScopeTarget(
  requestData: Record<string, unknown>,
): CreationScopeTarget | null {
  const parsed = personnelCreateSchema.safeParse(requestData)
  if (!parsed.success) return null
  return {
    buildingId: parsed.data.buildingId,
    baseFloorId: parsed.data.baseFloorId,
    organizationalUnitId: parsed.data.organizationalUnitId,
  }
}

export type TicketTarget =
  | { kind: 'creation'; requestTarget: CreationScopeTarget | null }
  | { kind: 'person'; row: PersonnelRow }
  | { kind: 'media'; row: MediaRow }

export async function loadTicketTarget(
  db: Executor,
  ticket: TicketRow,
): Promise<TicketTarget> {
  if (ticket.type === 'creation') {
    return {
      kind: 'creation',
      requestTarget: creationScopeTarget(ticket.request_data),
    }
  }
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
  throw new Error('Ticket has no target')
}

export function targetMatchesScope(
  scope: Scope,
  target: TicketTarget,
): boolean {
  if (target.kind === 'creation') {
    return (
      target.requestTarget !== null &&
      personnelInScope(scope, target.requestTarget)
    )
  }
  if (target.kind === 'person') {
    return personnelInScope(scope, personScopeTarget(target.row))
  }
  return mediaInScope(
    scope,
    target.row.type_buildings ?? [],
    mediaAssigneeScope(target.row),
  )
}

export async function canViewTicket(
  db: Executor,
  actor: Actor,
  ticket: TicketRow,
): Promise<boolean> {
  if (ticket.requester_id === actor.id) return true
  const scope = await loadScope(db, actor)
  if (scope.hasGlobalScope) return true
  const target = await loadTicketTarget(db, ticket)
  return targetMatchesScope(scope, target)
}

export async function requireTicketAccess(
  db: Executor,
  actor: Actor,
  ticket: TicketRow,
  requireScope = false,
): Promise<{ scope: Scope; target: TicketTarget }> {
  const allowed = await canViewTicket(db, actor, ticket)
  if (!allowed) throw new AppError(404, 'not_found', 'Tiquet no encontrado')
  const scope = await loadScope(db, actor)
  const target = await loadTicketTarget(db, ticket)
  if (requireScope && !targetMatchesScope(scope, target)) {
    throw new AppError(404, 'not_found', 'Tiquet no encontrado')
  }
  return { scope, target }
}

export function ticketScopeCondition(actor: Actor, scope: Scope): SQL {
  if (scope.hasGlobalScope) return sql`true`
  const conditions: SQL[] = [sql`t.requester_id = ${actor.id}`]
  conditions.push(sql`
    exists (
      select 1 from public.personnel p
      where p.id = t.target_person_id
        and ${personnelScopeCondition(
          scope,
          sql`p.building_id`,
          sql`p.organizational_unit_id`,
        )}
    )
  `)
  conditions.push(sql`
    t.target_media_id is not null
    and ${mediaScopeCondition(scope, sql`t.target_media_id`)}
  `)
  conditions.push(sql`
    t.type = 'creation'
    and ${personnelScopeCondition(
      scope,
      sql`(t.request_data->>'buildingId')`,
      sql`(t.request_data->>'organizationalUnitId')`,
    )}
  `)
  return sql`(${sql.join(conditions, sql` or `)})`
}

export async function listTickets(
  db: Database,
  actor: Actor,
  query: TicketListQuery,
): Promise<PageResult<TicketDto>> {
  const scope = await loadScope(db, actor)
  const conditions: SQL[] = [ticketScopeCondition(actor, scope)]
  if (query.status?.length)
    conditions.push(valueIn(sql`t.status`, query.status))
  if (query.type?.length) conditions.push(valueIn(sql`t.type`, query.type))
  if (query.attending === 'me') {
    conditions.push(sql`t.attending_by = ${actor.id}`)
  }
  if (query.requested === 'me') {
    conditions.push(sql`t.requester_id = ${actor.id}`)
  }
  const search = ticketSearchCondition(query.search)
  if (search) conditions.push(search)
  pushTicketTargetFilters(conditions, query)
  const where = sql.join(conditions, sql` and `)
  const rows = await db.execute(sql`
    ${TICKET_SELECT}
    where ${where}
    order by t.created_at desc, t.id
    limit ${query.pageSize} offset ${offsetOf(query.page, query.pageSize)}
  `)
  const count = await db.execute(sql`
    select count(*)::int as total
    from public.tickets t
    join public.users u on u.id = t.requester_id
    left join public.personnel p on p.id = t.target_person_id
    left join public.access_media m on m.id = t.target_media_id
    where ${where}
  `)
  const total = (count.rows[0] as { total: number } | undefined)?.total ?? 0
  return pageResult((rows.rows as TicketRow[]).map(toTicketDto), total, query)
}
