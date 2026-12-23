import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { personnelInScope } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { AppError } from '../http/errors.js'
import {
  loadAssignment,
  loadPersonForScope,
  recordMediaChange,
  requireMediaForActor,
  toAssignmentDto,
  type AssignmentDto,
} from './assignments.js'

export async function programAssignment(
  db: Database,
  actor: Actor,
  assignmentId: string,
): Promise<AssignmentDto> {
  return db.transaction(async (tx) => {
    const assignment = await loadAssignment(tx, assignmentId)
    const { media, scope } = await requireMediaForActor(
      tx,
      actor,
      assignment.media_id,
    )
    const person = await loadPersonForScope(tx, assignment.person_id)
    if (
      !personnelInScope(scope, {
        buildingId: person.building_id,
        baseFloorId: person.base_floor_id,
        organizationalUnitId: person.organizational_unit_id,
      })
    ) {
      throw new AppError(404, 'not_found', 'Asignación no encontrada')
    }
    if (assignment.ended_at) {
      throw new AppError(409, 'invalid_state', 'La asignación ya terminó')
    }
    if (!media.requires_programming) {
      throw new AppError(
        409,
        'invalid_state',
        'El tipo de medio no requiere programación',
      )
    }
    await tx.execute(sql`
      update public.media_assignments
      set programmed_at = coalesce(programmed_at, now())
      where id = ${assignmentId}
    `)
    await recordMediaChange(tx, {
      actor,
      media,
      person,
      actionType: 'programming',
      payload: { assignmentId },
      auditEntityType: 'media_assignment',
      auditEntityId: assignmentId,
      auditAction: 'programmed',
    })
    return toAssignmentDto(await loadAssignment(tx, assignmentId))
  })
}

export async function deliverAssignmentWithoutResponsiva(
  db: Database,
  actor: Actor,
  assignmentId: string,
): Promise<AssignmentDto> {
  return db.transaction(async (tx) => {
    const assignment = await loadAssignment(tx, assignmentId)
    const { media, scope } = await requireMediaForActor(
      tx,
      actor,
      assignment.media_id,
    )
    const person = await loadPersonForScope(tx, assignment.person_id)
    if (
      !personnelInScope(scope, {
        buildingId: person.building_id,
        baseFloorId: person.base_floor_id,
        organizationalUnitId: person.organizational_unit_id,
      })
    ) {
      throw new AppError(404, 'not_found', 'Asignación no encontrada')
    }
    if (assignment.ended_at) {
      throw new AppError(409, 'invalid_state', 'La asignación ya terminó')
    }
    if (media.requires_responsiva) {
      throw new AppError(
        409,
        'responsiva_required',
        'El tipo de medio requiere responsiva',
      )
    }
    if (media.requires_programming && !assignment.programmed_at) {
      throw new AppError(
        409,
        'programming_required',
        'El medio requiere programación antes de entregarse',
      )
    }
    await tx.execute(sql`
      update public.media_assignments
      set delivered_at = coalesce(delivered_at, now())
      where id = ${assignmentId}
    `)
    await tx.execute(sql`
      update public.access_media set status = 'delivered'
      where id = ${media.id}
    `)
    await recordMediaChange(tx, {
      actor,
      media,
      person,
      actionType: 'delivery',
      payload: { assignmentId },
      auditEntityType: 'media_assignment',
      auditEntityId: assignmentId,
      auditAction: 'delivered',
    })
    return toAssignmentDto(await loadAssignment(tx, assignmentId))
  })
}
