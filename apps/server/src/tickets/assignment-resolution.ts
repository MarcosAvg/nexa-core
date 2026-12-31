import type { Actor } from '../auth/authorization.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import {
  assignMediaInTransaction,
  requireMediaForActor,
} from '../media/assignments.js'
import { createAndAssignMediaInTransaction } from '../media/create-and-assign.js'
import { assertPersonHasMediaTypeAccess } from './assignment-request.js'
import type { TicketRow, TicketTarget } from './repository.js'
import type { ResolveTicketInput } from './schemas.js'

export async function resolveAssignmentTicket(input: {
  tx: Executor
  actor: Actor
  ticket: TicketRow
  target: TicketTarget
  input: ResolveTicketInput
}): Promise<Record<string, unknown>> {
  const { tx, actor, ticket, target, input: resolution } = input
  if (target.kind !== 'person') {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  const mediaTypeId = ticket.request_data.mediaTypeId
  if (typeof mediaTypeId !== 'string') {
    throw new AppError(
      422,
      'invalid_assignment',
      'El tiquet no indica un tipo de medio',
    )
  }
  await assertPersonHasMediaTypeAccess(tx, target.row.id, mediaTypeId)
  const hasMedia = Boolean(resolution.mediaId)
  const hasNewMedia = resolution.newMediaIdentifier !== undefined
  if (hasMedia && hasNewMedia) {
    throw new AppError(
      422,
      'invalid_assignment',
      'Indica un solo medio para la asignación',
    )
  }
  if (resolution.mediaId) {
    const { media } = await requireMediaForActor(tx, actor, resolution.mediaId)
    if (media.media_type_id !== mediaTypeId) {
      throw new AppError(
        422,
        'invalid_assignment',
        'El medio no corresponde al tipo solicitado',
      )
    }
    const assignment = await assignMediaInTransaction(tx, actor, {
      mediaId: media.id,
      personId: target.row.id,
      ticketId: ticket.id,
    })
    return { mediaId: media.id, assignmentId: assignment.id }
  }
  if (hasNewMedia) {
    const result = await createAndAssignMediaInTransaction(
      tx,
      actor,
      {
        mediaTypeId,
        identifier: resolution.newMediaIdentifier?.trim() || null,
        personId: target.row.id,
      },
      ticket.id,
    )
    return { mediaId: result.media.id, assignmentId: result.assignment.id }
  }
  throw new AppError(422, 'media_required', 'Indica el medio a asignar')
}
