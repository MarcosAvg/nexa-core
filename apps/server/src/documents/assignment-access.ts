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
  delivered_at: Date | null
  ended_at: Date | null
  media_status: string
  media_identifier: string | null
  first_name: string
  last_name: string
  organizational_unit_id: string
  building_node_id: string
  base_floor_node_id: string
  type_access_nodes: string[] | null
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
      ma.delivered_at,
      ma.ended_at,
      am.status as media_status,
      am.identifier as media_identifier,
      p.first_name,
      p.last_name,
      p.organizational_unit_id,
      p.building_node_id,
      p.base_floor_node_id,
      (
        select array_agg(a.location_node_id)
        from public.media_type_access_nodes a
        where a.media_type_id = am.media_type_id
      ) as type_access_nodes,
      exists (
        select 1 from public.signed_documents sd
        where sd.assignment_id = ma.id
      ) as already_signed
    from public.media_assignments ma
    join public.access_media am on am.id = ma.media_id
    join public.personnel p on p.id = ma.person_id
    where ma.id = ${assignmentId}
    limit 1
  `)
  const row = result.rows[0] as AssignmentRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Asignación no encontrada')
  return row
}

function assignmentInScope(scope: Scope, row: AssignmentRow): boolean {
  return (
    mediaInScope(scope, row.type_access_nodes ?? []) ||
    personnelInScope(scope, {
      buildingNodeId: row.building_node_id,
      baseFloorNodeId: row.base_floor_node_id,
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
  return row
}
