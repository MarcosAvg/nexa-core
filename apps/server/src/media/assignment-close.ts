import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { mediaInScope, personnelInScope } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { AppError } from '../http/errors.js'
import {
  loadAssignment,
  loadPersonForScope,
  personTarget,
  recordMediaChange,
  requireMediaForActor,
  toAssignmentDto,
  type AssignmentDto,
} from './assignments.js'

async function closeAssignment(
  db: Database,
  actor: Actor,
  assignmentId: string,
  reason: 'returned' | 'retired',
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
      !personnelInScope(scope, personTarget(person)) ||
      !mediaInScope(scope, media.type_buildings ?? [], {
        buildingId: person.building_id,
        organizationalUnitId: person.organizational_unit_id,
      })
    ) {
      throw new AppError(404, 'not_found', 'Asignación no encontrada')
    }
    if (assignment.ended_at) {
      throw new AppError(409, 'invalid_state', 'La asignación ya terminó')
    }
    await tx.execute(sql`
      update public.media_assignments
      set ended_at = now(), end_reason = ${reason}
      where id = ${assignmentId}
    `)
    await tx.execute(sql`
      update public.access_media
      set status = ${reason === 'returned' ? 'available' : 'retired'}
      where id = ${media.id}
    `)
    await recordMediaChange(tx, {
      actor,
      media,
      person,
      actionType: reason,
      payload: { assignmentId, reason },
      auditEntityType: 'media_assignment',
      auditEntityId: assignmentId,
      auditAction: reason,
    })
    return toAssignmentDto(await loadAssignment(tx, assignmentId))
  })
}

export function returnAssignment(
  db: Database,
  actor: Actor,
  assignmentId: string,
): Promise<AssignmentDto> {
  return closeAssignment(db, actor, assignmentId, 'returned')
}

export function retireAssignment(
  db: Database,
  actor: Actor,
  assignmentId: string,
): Promise<AssignmentDto> {
  return closeAssignment(db, actor, assignmentId, 'retired')
}
