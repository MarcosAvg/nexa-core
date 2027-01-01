import { sql } from 'drizzle-orm'

import { loadScope, personnelInScope } from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import {
  nullableUpdate,
  recordPersonnelAction,
  requireScopedPerson,
  valueOr,
  type ActionBase,
} from './action-support.js'
import { assertFloorInBuilding } from './location.js'
import { loadPersonnelRow, type PersonnelRow } from './repository.js'
import type { PersonnelCreateInput, PersonnelUpdateInput } from './schemas.js'

function withoutAccess<T extends { access?: unknown }>(data: T) {
  const payload = { ...data }
  delete payload.access
  return payload
}

type CreateInput = ActionBase & { data: PersonnelCreateInput }
type UpdateInput = ActionBase & { id: string; data: PersonnelUpdateInput }

export async function createPersonnelRecord({
  tx,
  actor,
  data,
  ticketId,
}: CreateInput): Promise<PersonnelRow> {
  const scope = await loadScope(tx, actor)
  const target = {
    buildingId: data.buildingId,
    baseFloorId: data.baseFloorId,
    organizationalUnitId: data.organizationalUnitId,
  }
  if (!personnelInScope(scope, target)) {
    throw new AppError(404, 'not_found', 'Recurso fuera de alcance')
  }
  const created = await tx.execute(sql`
    insert into public.personnel (
      first_name, last_name, employee_number, email, phone,
      organizational_unit_id, area_team, position, building_id, base_floor_id,
      schedule_start_time, schedule_end_time, schedule_id, user_id
    ) values (
      ${data.firstName}, ${data.lastName}, ${data.employeeNumber ?? null},
      ${data.email ?? null}, ${data.phone ?? null},
      ${data.organizationalUnitId}, ${data.areaTeam}, ${data.position},
      ${data.buildingId}, ${data.baseFloorId},
      ${data.scheduleStartTime}::time, ${data.scheduleEndTime}::time,
      ${data.scheduleId}, ${data.userId ?? null}
    ) returning id
  `)
  const id = (created.rows[0] as { id: string }).id
  const row = await loadPersonnelRow(tx, id)
  await recordPersonnelAction({
    tx,
    actor,
    row,
    actionType: 'create',
    payload: withoutAccess(data),
    ticketId,
  })
  return row
}

type UpdateValues = {
  firstName: string
  lastName: string
  employeeNumber: string | null | undefined
  email: string | null | undefined
  phone: string | null | undefined
  organizationalUnitId: string
  areaTeam: string
  position: string
  buildingId: string
  baseFloorId: string
  scheduleStartTime: string
  scheduleEndTime: string
  scheduleId: string | null
  userId: string | null | undefined
}

function updateValues(
  row: PersonnelRow,
  data: PersonnelUpdateInput,
): UpdateValues {
  return {
    firstName: valueOr(data.firstName, row.first_name),
    lastName: valueOr(data.lastName, row.last_name),
    employeeNumber: data.employeeNumber,
    email: data.email,
    phone: data.phone,
    organizationalUnitId: valueOr(
      data.organizationalUnitId,
      row.organizational_unit_id,
    ),
    areaTeam: valueOr(data.areaTeam, row.area_team),
    position: valueOr(data.position, row.position),
    buildingId: valueOr(data.buildingId, row.building_id),
    baseFloorId: valueOr(data.baseFloorId, row.base_floor_id),
    scheduleStartTime: valueOr(data.scheduleStartTime, row.schedule_start_time),
    scheduleEndTime: valueOr(data.scheduleEndTime, row.schedule_end_time),
    scheduleId: valueOr(data.scheduleId, row.schedule_id),
    userId: data.userId,
  }
}

async function applyPersonnelUpdate(
  tx: Executor,
  id: string,
  values: UpdateValues,
): Promise<void> {
  await tx.execute(sql`
    update public.personnel
    set
      first_name = ${values.firstName},
      last_name = ${values.lastName},
      employee_number = ${nullableUpdate(values.employeeNumber, 'employee_number')},
      email = ${nullableUpdate(values.email, 'email')},
      phone = ${nullableUpdate(values.phone, 'phone')},
      organizational_unit_id = ${values.organizationalUnitId},
      area_team = ${values.areaTeam},
      position = ${values.position},
      building_id = ${values.buildingId},
      base_floor_id = ${values.baseFloorId},
      schedule_start_time = ${values.scheduleStartTime}::time,
      schedule_end_time = ${values.scheduleEndTime}::time,
      schedule_id = ${values.scheduleId},
      user_id = ${nullableUpdate(values.userId, 'user_id')}
    where id = ${id}
  `)
}

export async function updatePersonnelRecord({
  tx,
  actor,
  id,
  data,
  ticketId,
}: UpdateInput): Promise<PersonnelRow> {
  const { scope } = await requireScopedPerson(tx, actor, id)
  const current = await loadPersonnelRow(tx, id)
  const values = updateValues(current, data)
  const nextTarget = {
    organizationalUnitId: values.organizationalUnitId,
    buildingId: values.buildingId,
    baseFloorId: values.baseFloorId,
  }
  if (!personnelInScope(scope, nextTarget)) {
    throw new AppError(404, 'not_found', 'Recurso fuera de alcance')
  }
  await assertFloorInBuilding(tx, values.buildingId, values.baseFloorId)
  await applyPersonnelUpdate(tx, id, values)
  const updated = await loadPersonnelRow(tx, id)
  await recordPersonnelAction({
    tx,
    actor,
    row: updated,
    actionType: 'modify',
    payload: withoutAccess(data),
    ticketId,
  })
  return updated
}
