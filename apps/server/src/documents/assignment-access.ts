import { sql } from 'drizzle-orm'

import {
  mediaInScope,
  personnelInScope,
  type Scope,
} from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'

export type AssignmentRow = {
  assignment_id: string
  media_id: string
  person_id: string
  programmed_at: Date | null
  requires_programming: boolean
  delivered_at: Date | null
  ended_at: Date | null
  media_status: string
  media_identifier: string | null
  media_type_name: string
  first_name: string
  last_name: string
  employee_number: string | null
  organizational_unit_name: string
  organizational_unit_id: string
  building_id: string
  base_floor_id: string
  type_buildings: string[] | null
  already_signed: boolean
}

async function loadAssignment(
  db: Executor,
  assignmentId: string,
): Promise<AssignmentRow> {
  const result = await db.execute(sql`
    select
      ma.id as assignment_id,
      ma.media_id,
      ma.person_id,
      ma.programmed_at,
      ma.delivered_at,
      ma.ended_at,
      mt.requires_programming,
      am.status as media_status,
      am.identifier as media_identifier,
      mt.name as media_type_name,
      p.first_name,
      p.last_name,
      p.employee_number,
      ou.name as organizational_unit_name,
      p.organizational_unit_id,
      p.building_id,
      p.base_floor_id,
      (
        select array_agg(a.building_id)
        from public.media_type_buildings a
        where a.media_type_id = am.media_type_id
      ) as type_buildings,
      exists (
        select 1 from public.signed_documents sd
        where sd.assignment_id = ma.id
      ) as already_signed
    from public.media_assignments ma
    join public.access_media am on am.id = ma.media_id
    join public.media_types mt on mt.id = am.media_type_id
    join public.personnel p on p.id = ma.person_id
    join public.organizational_units ou on ou.id = p.organizational_unit_id
    where ma.id = ${assignmentId}
    limit 1
  `)
  const row = result.rows[0] as AssignmentRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Asignación no encontrada')
  return row
}

function assignmentInScope(scope: Scope, row: AssignmentRow): boolean {
  return (
    mediaInScope(scope, row.type_buildings ?? [], {
      buildingId: row.building_id,
      organizationalUnitId: row.organizational_unit_id,
    }) ||
    personnelInScope(scope, {
      buildingId: row.building_id,
      baseFloorId: row.base_floor_id,
      organizationalUnitId: row.organizational_unit_id,
    })
  )
}

export async function requireDeliverable(
  db: Executor,
  scope: Scope,
  assignmentId: string,
): Promise<AssignmentRow> {
  const row = await loadAssignment(db, assignmentId)
  if (!assignmentInScope(scope, row)) {
    throw new AppError(404, 'not_found', 'Asignación no encontrada')
  }
  if (row.ended_at) {
    throw new AppError(409, 'assignment_ended', 'La asignación ya terminó')
  }
  if (row.delivered_at || row.already_signed) {
    throw new AppError(
      409,
      'already_signed',
      'La asignación ya tiene responsiva',
    )
  }
  if (row.media_status !== 'assigned') {
    throw new AppError(409, 'invalid_state', 'El medio no está asignado')
  }
  if (row.requires_programming && !row.programmed_at) {
    throw new AppError(
      409,
      'programming_required',
      'El medio requiere programación antes de entregarse',
    )
  }
  return row
}
