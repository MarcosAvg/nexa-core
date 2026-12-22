import { sql, type SQL } from 'drizzle-orm'

import { validateAccessNodes } from '../access/nodes.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  locationScopeCondition,
  organizationalScopeCondition,
  personnelInScope,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp } from '../http/time.js'
import { offsetOf, pageResult, type PageResult } from '../http/pagination.js'
import {
  loadAccessSummaries,
  type AccessSummary,
  type PersonMediaSummary,
} from './access-situation.js'
import {
  recordPersonnelAction,
  requireScopedPerson,
  translatePersonnelError,
} from './action-support.js'
import { createPersonnelRecord, updatePersonnelRecord } from './actions.js'
import {
  blockPersonnelRecord,
  reactivatePersonnelRecord,
  terminatePersonnelRecord,
  unblockPersonnelRecord,
} from './status-actions.js'
import {
  loadPersonnelRow,
  PERSONNEL_SELECT,
  personScopeTarget,
  shortTime,
  type PersonnelRow,
} from './repository.js'
import type {
  PersonnelCreateInput,
  PersonnelListQuery,
  PersonnelUpdateInput,
} from './schemas.js'

export type PersonnelDto = {
  id: string
  firstName: string
  lastName: string
  employeeNumber: string | null
  organizationalUnitId: string
  areaTeam: string
  position: string
  buildingNodeId: string
  baseFloorNodeId: string
  scheduleStartTime: string
  scheduleEndTime: string
  scheduleDays: number[]
  administrativeStatus: string
  userId: string | null
  accessSituation: string
  inProcess: boolean
  media: PersonMediaSummary[]
  authorizedAccessNodeIds: string[]
  effectiveAccessNodeIds: string[]
  createdAt: string
  updatedAt: string
}

const EMPTY_SUMMARY: AccessSummary = {
  accessSituation: 'without_access',
  inProcess: false,
  media: [],
  authorizedAccessNodeIds: [],
  effectiveAccessNodeIds: [],
}

function summaryFields(summary: AccessSummary = EMPTY_SUMMARY) {
  return {
    accessSituation: summary.accessSituation,
    inProcess: summary.inProcess,
    media: summary.media,
    authorizedAccessNodeIds: summary.authorizedAccessNodeIds,
    effectiveAccessNodeIds: summary.effectiveAccessNodeIds,
  }
}

function toDto(row: PersonnelRow, summary?: AccessSummary): PersonnelDto {
  return {
    ...summaryFields(summary),
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    employeeNumber: row.employee_number,
    organizationalUnitId: row.organizational_unit_id,
    areaTeam: row.area_team,
    position: row.position,
    buildingNodeId: row.building_node_id,
    baseFloorNodeId: row.base_floor_node_id,
    scheduleStartTime: shortTime(row.schedule_start_time),
    scheduleEndTime: shortTime(row.schedule_end_time),
    scheduleDays: row.schedule_days ?? [],
    administrativeStatus: row.administrative_status,
    userId: row.user_id,
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
  }
}

async function dtoForRow(
  db: Executor,
  row: PersonnelRow,
): Promise<PersonnelDto> {
  const summaries = await loadAccessSummaries(db, [row.id])
  return toDto(row, summaries.get(row.id))
}

function listConditions(
  scope: Awaited<ReturnType<typeof loadScope>>,
  query: PersonnelListQuery,
): SQL {
  const conditions: SQL[] = [
    sql`(
      ${locationScopeCondition(scope, sql`p.building_node_id`)}
      or ${locationScopeCondition(scope, sql`p.base_floor_node_id`)}
      or ${organizationalScopeCondition(scope, sql`p.organizational_unit_id`)}
    )`,
  ]
  if (query.search) {
    const pattern = `%${query.search}%`
    conditions.push(sql`(
      p.first_name ilike ${pattern}
      or p.last_name ilike ${pattern}
      or coalesce(p.employee_number, '') ilike ${pattern}
    )`)
  }
  if (query.administrativeStatus) {
    conditions.push(
      sql`p.administrative_status = ${query.administrativeStatus}`,
    )
  }
  if (query.organizationalUnitId) {
    conditions.push(
      sql`p.organizational_unit_id = ${query.organizationalUnitId}`,
    )
  }
  if (query.buildingNodeId) {
    conditions.push(sql`p.building_node_id = ${query.buildingNodeId}`)
  }
  return sql.join(conditions, sql` and `)
}

export async function listPersonnel(
  db: Database,
  actor: Actor,
  query: PersonnelListQuery,
): Promise<PageResult<PersonnelDto>> {
  const scope = await loadScope(db, actor)
  const rows = await db.execute(sql`
    ${PERSONNEL_SELECT}
    where ${listConditions(scope, query)}
    order by p.last_name, p.first_name, p.id
  `)
  const list = rows.rows as PersonnelRow[]
  const summaries = await loadAccessSummaries(
    db,
    list.map((row) => row.id),
  )
  let items = list.map((row) => toDto(row, summaries.get(row.id)))
  if (query.accessSituation) {
    items = items.filter(
      (item) => item.accessSituation === query.accessSituation,
    )
  }
  if (query.inProcess !== undefined) {
    items = items.filter((item) => item.inProcess === query.inProcess)
  }
  const total = items.length
  const start = offsetOf(query.page, query.pageSize)
  return pageResult(items.slice(start, start + query.pageSize), total, query)
}

export async function getPersonnel(
  db: Database,
  actor: Actor,
  id: string,
): Promise<PersonnelDto> {
  const scope = await loadScope(db, actor)
  const row = await loadPersonnelRow(db, id)
  if (!personnelInScope(scope, personScopeTarget(row))) {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  return dtoForRow(db, row)
}

type MutationInput =
  | { kind: 'create'; input: PersonnelCreateInput }
  | { kind: 'update'; id: string; input: PersonnelUpdateInput }
  | { kind: 'status'; id: string; action: 'block' | 'unblock' | 'reactivate' }
  | { kind: 'terminate'; id: string; mediaAction: 'return' | 'retire' }

async function runMutation(
  db: Database,
  actor: Actor,
  mutation: MutationInput,
): Promise<PersonnelDto> {
  try {
    return await db.transaction(async (tx) => {
      const base = { tx, actor }
      let row: PersonnelRow
      if (mutation.kind === 'create') {
        row = await createPersonnelRecord({ ...base, data: mutation.input })
      } else if (mutation.kind === 'update') {
        row = await updatePersonnelRecord({
          ...base,
          id: mutation.id,
          data: mutation.input,
        })
      } else if (mutation.kind === 'terminate') {
        row = await terminatePersonnelRecord({
          ...base,
          id: mutation.id,
          mediaAction: mutation.mediaAction,
        })
      } else if (mutation.action === 'block') {
        row = await blockPersonnelRecord({ ...base, id: mutation.id })
      } else if (mutation.action === 'unblock') {
        row = await unblockPersonnelRecord({ ...base, id: mutation.id })
      } else {
        row = await reactivatePersonnelRecord({ ...base, id: mutation.id })
      }
      return dtoForRow(tx, row)
    })
  } catch (error) {
    translatePersonnelError(error)
  }
}

export function createPersonnel(
  db: Database,
  actor: Actor,
  input: PersonnelCreateInput,
): Promise<PersonnelDto> {
  return runMutation(db, actor, { kind: 'create', input })
}

export function updatePersonnel(
  db: Database,
  actor: Actor,
  id: string,
  input: PersonnelUpdateInput,
): Promise<PersonnelDto> {
  return runMutation(db, actor, { kind: 'update', id, input })
}

export function blockPersonnel(
  db: Database,
  actor: Actor,
  id: string,
): Promise<PersonnelDto> {
  return runMutation(db, actor, { kind: 'status', id, action: 'block' })
}

export function unblockPersonnel(
  db: Database,
  actor: Actor,
  id: string,
): Promise<PersonnelDto> {
  return runMutation(db, actor, { kind: 'status', id, action: 'unblock' })
}

export function reactivatePersonnel(
  db: Database,
  actor: Actor,
  id: string,
): Promise<PersonnelDto> {
  return runMutation(db, actor, { kind: 'status', id, action: 'reactivate' })
}

export function terminatePersonnel(
  db: Database,
  actor: Actor,
  id: string,
  mediaAction: 'return' | 'retire',
): Promise<PersonnelDto> {
  return runMutation(db, actor, { kind: 'terminate', id, mediaAction })
}

export function replacePersonAccess(
  db: Database,
  actor: Actor,
  id: string,
  nodeIds: string[],
): Promise<PersonnelDto> {
  return db.transaction(async (tx) => {
    const { scope, row } = await requireScopedPerson(tx, actor, id)
    const nodes = await validateAccessNodes(tx, scope, nodeIds)
    await tx.execute(
      sql`delete from public.person_access_nodes where person_id = ${id}`,
    )
    await tx.execute(sql`
      insert into public.person_access_nodes (person_id, location_node_id)
      select ${id}, jsonb_array_elements_text(${JSON.stringify(nodes)}::jsonb)::uuid
    `)
    await recordPersonnelAction({
      tx,
      actor,
      row,
      actionType: 'access_updated',
      payload: { accessNodeIds: nodes },
    })
    return dtoForRow(tx, row)
  })
}
