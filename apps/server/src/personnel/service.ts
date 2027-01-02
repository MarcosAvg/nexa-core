import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope, personnelInScope } from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp } from '../http/time.js'
import { offsetOf, pageResult, type PageResult } from '../http/pagination.js'
import {
  loadAccessSummaries,
  type AccessSummary,
  type FloorAccessItem,
  type PersonMediaSummary,
  type SpecialAccessItem,
} from './access-situation.js'
import {
  recordPersonnelAction,
  requireScopedPerson,
  translatePersonnelError,
} from './action-support.js'
import { replacePersonAccessInTransaction } from './access-actions.js'
import { createPersonnelRecord, updatePersonnelRecord } from './actions.js'
import {
  blockPersonnelRecord,
  reactivatePersonnelRecord,
  terminatePersonnelRecord,
  unblockPersonnelRecord,
} from './status-actions.js'
import { personnelFilterConditions } from './filters.js'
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
  email: string | null
  phone: string | null
  organizationalUnitId: string
  areaTeam: string
  position: string
  buildingId: string
  baseFloorId: string
  scheduleStartTime: string
  scheduleEndTime: string
  scheduleId: string | null
  scheduleName: string | null
  scheduleDays: number[]
  administrativeStatus: string
  userId: string | null
  accessSituation: string
  inProcess: boolean
  media: PersonMediaSummary[]
  floorAccess: FloorAccessItem[]
  specialAccesses: SpecialAccessItem[]
  createdAt: string
  updatedAt: string
}

const EMPTY_SUMMARY: AccessSummary = {
  accessSituation: 'without_access',
  inProcess: false,
  media: [],
  floorAccess: [],
  specialAccesses: [],
}

function summaryFields(summary: AccessSummary = EMPTY_SUMMARY) {
  return {
    accessSituation: summary.accessSituation,
    inProcess: summary.inProcess,
    media: summary.media,
    floorAccess: summary.floorAccess,
    specialAccesses: summary.specialAccesses,
  }
}

export function toDto(
  row: PersonnelRow,
  summary?: AccessSummary,
): PersonnelDto {
  return {
    ...summaryFields(summary),
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    employeeNumber: row.employee_number,
    email: row.email,
    phone: row.phone,
    organizationalUnitId: row.organizational_unit_id,
    areaTeam: row.area_team,
    position: row.position,
    buildingId: row.building_id,
    baseFloorId: row.base_floor_id,
    scheduleStartTime: shortTime(row.schedule_start_time),
    scheduleEndTime: shortTime(row.schedule_end_time),
    scheduleId: row.schedule_id,
    scheduleName: row.schedule_name,
    scheduleDays: (row.schedule_days ?? []).map(Number),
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

export async function loadFilteredPersonnel(
  db: Database,
  actor: Actor,
  query: PersonnelListQuery,
): Promise<PersonnelDto[]> {
  const scope = await loadScope(db, actor)
  const rows = await db.execute(sql`
    ${PERSONNEL_SELECT}
    where ${sql.join(personnelFilterConditions(scope, query), sql` and `)}
    order by p.first_name, p.last_name, p.id
  `)
  const list = rows.rows as PersonnelRow[]
  const summaries = await loadAccessSummaries(
    db,
    list.map((row) => row.id),
  )
  let items = list.map((row) => toDto(row, summaries.get(row.id)))
  if (query.accessSituation?.length) {
    const wanted = new Set<string>(query.accessSituation)
    items = items.filter((item) => wanted.has(item.accessSituation))
  }
  if (query.inProcess?.length) {
    const wanted = new Set<string>(query.inProcess)
    items = items.filter((item) => wanted.has(String(item.inProcess)))
  }
  return items
}

export async function listPersonnel(
  db: Database,
  actor: Actor,
  query: PersonnelListQuery,
): Promise<PageResult<PersonnelDto>> {
  const items = await loadFilteredPersonnel(db, actor, query)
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
      const access =
        mutation.kind === 'create' || mutation.kind === 'update'
          ? mutation.input.access
          : undefined
      if (access) {
        await replacePersonAccessInTransaction({
          tx,
          actor,
          id: row.id,
          input: access,
        })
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

export type PersonnelEmailDto = { id: string; email: string }

export async function updatePersonnelEmail(
  db: Database,
  actor: Actor,
  id: string,
  email: string,
): Promise<PersonnelEmailDto> {
  return db.transaction(async (tx) => {
    await requireScopedPerson(tx, actor, id)
    await tx.execute(sql`
      update public.personnel set email = ${email} where id = ${id}
    `)
    const updated = await loadPersonnelRow(tx, id)
    await recordPersonnelAction({
      tx,
      actor,
      row: updated,
      actionType: 'modify',
      payload: { email },
    })
    return { id: updated.id, email: updated.email ?? email }
  })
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
