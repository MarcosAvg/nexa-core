import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'

export type PersonnelRow = {
  id: string
  first_name: string
  last_name: string
  employee_number: string | null
  organizational_unit_id: string
  area_team: string
  position: string
  building_node_id: string
  base_floor_node_id: string
  schedule_start_time: string
  schedule_end_time: string
  administrative_status: string
  user_id: string | null
  created_at: Date
  updated_at: Date
  schedule_days: number[] | null
}

export const PERSONNEL_SELECT = sql`
  select
    p.id,
    p.first_name,
    p.last_name,
    p.employee_number,
    p.organizational_unit_id,
    p.area_team,
    p.position,
    p.building_node_id,
    p.base_floor_node_id,
    p.schedule_start_time::text as schedule_start_time,
    p.schedule_end_time::text as schedule_end_time,
    p.administrative_status,
    p.user_id,
    p.created_at,
    p.updated_at,
    coalesce((
      select array_agg(d.day_of_week order by d.day_of_week)
      from public.personnel_schedule_days d
      where d.personnel_id = p.id
    ), '{}') as schedule_days
  from public.personnel p
`

export async function loadPersonnelRow(
  db: Executor,
  id: string,
): Promise<PersonnelRow> {
  const result = await db.execute(
    sql`${PERSONNEL_SELECT} where p.id = ${id} limit 1`,
  )
  const row = result.rows[0] as PersonnelRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Persona no encontrada')
  return row
}

export function personScopeTarget(row: PersonnelRow) {
  return {
    buildingNodeId: row.building_node_id,
    baseFloorNodeId: row.base_floor_node_id,
    organizationalUnitId: row.organizational_unit_id,
  }
}

export function shortTime(value: string): string {
  return value.slice(0, 5)
}
