import { sql } from 'drizzle-orm'

import { validatePersonAccess } from '../access/nodes.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  personnelInScope,
  type Scope,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { isUniqueViolation, violatedConstraint } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import { loadMediaRow } from '../media/inventory.js'
import { replaceMediaSchema } from '../media/schemas.js'
import { assertValidReplacement } from '../media/replacement.js'
import { loadPersonnelRow, personScopeTarget } from '../personnel/repository.js'
import { applyTicketResolution } from './actions.js'
import { validateAssignmentRequest } from './assignment-request.js'
import { findDuplicateTickets } from './duplicates.js'
import { loadDetail, type TicketDetailDto } from './detail.js'
import { takeOverIfOwnerIneligible } from './owner.js'
import {
  loadTicketRow,
  requireTicketAccess,
  targetMatchesScope,
  type TicketTarget,
} from './repository.js'
import type { ResolveTicketInput, TicketCreateInput } from './schemas.js'
import { resolveTicketOutcome } from './outcomes.js'
import { parseAccessPayload, parseTicketRequestData } from './schemas.js'
import {
  assertCanAttendTicket,
  auditTicket,
  notifyRequester,
  notifyResolvers,
  type DuplicateTicket,
} from './shared.js'

export { listTickets } from './repository.js'
export { getTicket } from './detail.js'
export { transitionTicket } from './transitions.js'

type RequestTarget = {
  buildingId: string
  baseFloorId: string
  organizationalUnitId: string
}

async function validateCreationTarget(
  db: Executor,
  actor: Actor,
  input: TicketCreateInput,
): Promise<RequestTarget> {
  if (input.targetPersonId || input.targetMediaId) {
    throw new AppError(
      422,
      'invalid_target',
      'Un alta no tiene destino existente',
    )
  }
  const data = parseTicketRequestData('creation', input.requestData)
  const target = {
    buildingId: String(data.buildingId),
    baseFloorId: String(data.baseFloorId),
    organizationalUnitId: String(data.organizationalUnitId),
  }
  const scope = await loadScope(db, actor)
  if (!personnelInScope(scope, target)) {
    throw new AppError(404, 'not_found', 'Recurso fuera de alcance')
  }
  return target
}

async function validatePersonTarget(
  db: Executor,
  scope: Scope,
  input: TicketCreateInput,
): Promise<TicketTarget> {
  if (!input.targetPersonId || input.targetMediaId) {
    throw new AppError(422, 'invalid_target', 'El tiquet requiere una persona')
  }
  const person = await loadPersonnelRow(db, input.targetPersonId)
  if (!personnelInScope(scope, personScopeTarget(person))) {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  return { kind: 'person', row: person }
}

async function validateMediaTarget(
  db: Executor,
  scope: Scope,
  input: TicketCreateInput,
): Promise<TicketTarget> {
  if (!input.targetMediaId || input.targetPersonId) {
    throw new AppError(422, 'invalid_target', 'El tiquet requiere un medio')
  }
  const media = await loadMediaRow(db, input.targetMediaId)
  const target: TicketTarget = { kind: 'media', row: media }
  if (!targetMatchesScope(scope, target)) {
    throw new AppError(404, 'not_found', 'Medio no encontrado')
  }
  return target
}

async function validateTicketTarget(
  db: Executor,
  actor: Actor,
  input: TicketCreateInput,
): Promise<{
  target: TicketTarget | null
  requestTarget: RequestTarget | null
}> {
  if (input.type === 'creation') {
    return {
      target: null,
      requestTarget: await validateCreationTarget(db, actor, input),
    }
  }
  const scope = await loadScope(db, actor)
  if (
    [
      'modification',
      'termination',
      'block',
      'replacement',
      'assignment',
    ].includes(input.type)
  ) {
    return {
      target: await validatePersonTarget(db, scope, input),
      requestTarget: null,
    }
  }
  return {
    target: await validateMediaTarget(db, scope, input),
    requestTarget: null,
  }
}

async function validateTicketRequestRelations(input: {
  tx: Executor
  actor: Actor
  type: TicketCreateInput['type']
  requestData: Record<string, unknown>
  target: TicketTarget | null
}): Promise<void> {
  const { tx, actor, type, requestData, target } = input
  if (type === 'creation' || type === 'modification') {
    const access = parseAccessPayload(requestData)
    if (access) {
      const scope = await loadScope(tx, actor)
      await validatePersonAccess(
        tx,
        scope,
        access.floorAccess,
        access.specialAccessIds,
      )
    }
  }
  if (type === 'replacement' && target?.kind === 'person') {
    const data = replaceMediaSchema.parse(requestData)
    await assertValidReplacement({
      tx,
      actor,
      personId: target.row.id,
      ticketId: null,
      ...data,
    })
  }
  if (type === 'assignment') {
    await validateAssignmentRequest({ tx, actor, target, requestData })
  }
}

export async function createTicket(
  db: Database,
  actor: Actor,
  input: TicketCreateInput,
): Promise<{ ticket: TicketDetailDto; duplicates: DuplicateTicket[] }> {
  return db.transaction(async (tx) => {
    const requestData = parseTicketRequestData(input.type, input.requestData)
    const { target, requestTarget } = await validateTicketTarget(
      tx,
      actor,
      input,
    )
    await validateTicketRequestRelations({
      tx,
      actor,
      type: input.type,
      requestData,
      target,
    })
    const duplicates = await findDuplicateTickets(tx, input, requestData)
    const created = await tx.execute(sql`
      insert into public.tickets (
        type, requester_id, target_person_id, target_media_id,
        description, request_data
      ) values (
        ${input.type}, ${actor.id}, ${input.targetPersonId ?? null},
        ${input.targetMediaId ?? null}, ${input.description ?? null},
        ${JSON.stringify(requestData)}::jsonb
      ) returning id
    `)
    const ticketId = (created.rows[0] as { id: string }).id
    await auditTicket({
      tx,
      actor,
      ticketId,
      action: 'created',
      data: { type: input.type },
    })
    await notifyResolvers({
      tx,
      actor,
      ticketId,
      ticketType: input.type,
      eventType: 'ticket.created',
      matches: (scope) => {
        if (requestTarget) return personnelInScope(scope, requestTarget)
        return target ? targetMatchesScope(scope, target) : false
      },
    })
    const ticket = await loadDetail(tx, await loadTicketRow(tx, ticketId))
    return { ticket, duplicates }
  })
}

async function resolveTicketInTransaction(
  tx: Executor,
  actor: Actor,
  id: string,
  input: ResolveTicketInput,
): Promise<TicketDetailDto> {
  await tx.execute(sql`
    select id from public.tickets where id = ${id} for update
  `)
  const ticket = await loadTicketRow(tx, id)
  const { target } = await requireTicketAccess(tx, actor, ticket, true)
  assertCanAttendTicket(actor, ticket.type)
  const takeOver = await takeOverIfOwnerIneligible(tx, actor, ticket)
  if (!['in_progress', 'paused'].includes(ticket.status)) {
    throw new AppError(409, 'invalid_transition', 'Transición no permitida')
  }
  const outcome = resolveTicketOutcome(ticket.type, input)
  const applied = await applyTicketResolution({
    tx,
    actor,
    ticket,
    target,
    input,
    outcome,
  })
  const resolutionData = input.note ? { ...applied, note: input.note } : applied
  await tx.execute(sql`
    update public.tickets
    set
      status = 'resolved',
      attending_by = case
        when ${takeOver} then ${actor.id}::uuid
        else attending_by
      end,
      resolution_outcome = ${outcome},
      resolution_data = ${JSON.stringify(resolutionData)}::jsonb,
      pause_reason = null
    where id = ${id}
  `)
  await auditTicket({
    tx,
    actor,
    ticketId: id,
    action: 'resolved',
    data: { outcome, note: input.note ?? null },
  })
  await notifyRequester(tx, ticket, 'ticket.resolved')
  return loadDetail(tx, await loadTicketRow(tx, id))
}

export async function resolveTicket(
  db: Database,
  actor: Actor,
  id: string,
  input: ResolveTicketInput,
): Promise<TicketDetailDto> {
  try {
    return await db.transaction((tx) =>
      resolveTicketInTransaction(tx, actor, id, input),
    )
  } catch (error) {
    if (isUniqueViolation(error)) {
      if (violatedConstraint(error) === 'personnel_user_id_key') {
        throw new AppError(
          409,
          'account_already_linked',
          'La cuenta ya está vinculada a otra persona',
        )
      }
      throw new AppError(
        409,
        'identifier_taken',
        'Ya existe un medio con ese folio en este tipo',
      )
    }
    throw error
  }
}
