import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { isForeignKeyViolation, isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import { reorderGroup, type ReorderInput } from '../ordering.js'
import type { ScheduleCreateInput, ScheduleUpdateInput } from './schemas.js'

export type ScheduleDto = {
  id: string
  name: string
  days: number[]
  sortOrder: number | null
}

type ScheduleRow = {
  id: string
  name: string
  days: number[] | string[] | null
  sort_order: number | null
}

const SCHEDULE_SELECT = sql`
  select id, name, days, sort_order from public.schedules
`

function toDto(row: ScheduleRow): ScheduleDto {
  return {
    id: row.id,
    name: row.name,
    days: (row.days ?? []).map(Number),
    sortOrder: row.sort_order,
  }
}

function daysArray(days: number[]) {
  return sql`array(
    select jsonb_array_elements_text(${JSON.stringify(days)}::jsonb)::smallint
  )`
}

export async function listSchedules(db: Database): Promise<ScheduleDto[]> {
  const result = await db.execute(
    sql`${SCHEDULE_SELECT} order by sort_order nulls last, name, id`,
  )
  return (result.rows as ScheduleRow[]).map(toDto)
}

async function getSchedule(db: Executor, id: string): Promise<ScheduleDto> {
  const result = await db.execute(
    sql`${SCHEDULE_SELECT} where id = ${id} limit 1`,
  )
  const row = result.rows[0] as ScheduleRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Horario no encontrado')
  return toDto(row)
}

export async function createSchedule(
  db: Database,
  actor: Actor,
  input: ScheduleCreateInput,
): Promise<ScheduleDto> {
  try {
    return await db.transaction(async (tx) => {
      const result = await tx.execute(sql`
        insert into public.schedules (name, days)
        values (${input.name}, ${daysArray(input.days)}) returning id
      `)
      const id = (result.rows[0] as { id: string }).id
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'schedule',
        entityId: id,
        action: 'created',
        data: input,
      })
      return getSchedule(tx, id)
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'name_taken',
        'Ya existe un horario con ese nombre',
      )
    }
    throw error
  }
}

export async function updateSchedule(
  db: Database,
  actor: Actor,
  id: string,
  input: ScheduleUpdateInput,
): Promise<ScheduleDto> {
  const name = input.name === undefined ? sql`name` : sql`${input.name}`
  const days =
    input.days === undefined ? sql`days` : sql`${daysArray(input.days)}`
  try {
    return await db.transaction(async (tx) => {
      const result = await tx.execute(sql`
        update public.schedules
        set name = ${name}, days = ${days}
        where id = ${id} returning id
      `)
      if (result.rowCount === 0) {
        throw new AppError(404, 'not_found', 'Horario no encontrado')
      }
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'schedule',
        entityId: id,
        action: 'updated',
        data: input,
      })
      return getSchedule(tx, id)
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'name_taken',
        'Ya existe un horario con ese nombre',
      )
    }
    throw error
  }
}

export async function reorderSchedules(
  db: Database,
  actor: Actor,
  input: ReorderInput,
): Promise<void> {
  await db.transaction(async (tx) => {
    await reorderGroup(tx, {
      table: 'schedules',
      ids: input.ids,
      entityType: 'schedule',
      actorId: actor.id,
    })
  })
}

export async function deleteSchedule(
  db: Database,
  actor: Actor,
  id: string,
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const result = await tx.execute(
        sql`delete from public.schedules where id = ${id} returning id`,
      )
      if (result.rowCount === 0) {
        throw new AppError(404, 'not_found', 'Horario no encontrado')
      }
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'schedule',
        entityId: id,
        action: 'deleted',
      })
    })
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new AppError(409, 'in_use', 'El horario está en uso')
    }
    throw error
  }
}
