import { validatePersonAccess } from '../access/nodes.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  personnelInScope,
  type Scope,
} from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { loadMediaRow } from '../media/inventory.js'
import {
  assertValidReplacement,
  assertValidReplacementRequest,
} from '../media/replacement.js'
import { assertFloorInBuilding } from '../personnel/location.js'
import { loadPersonnelRow, personScopeTarget } from '../personnel/repository.js'
import { validateAssignmentRequest } from './assignment-request.js'
import { targetMatchesScope, type TicketTarget } from './repository.js'
import {
  parseAccessPayload,
  parseTicketRequestData,
  type TicketCreateInput,
} from './schemas.js'

type RequestTarget = {
  buildingId: string
  baseFloorId: string
  organizationalUnitId: string
}

export type ValidatedTicketRequest = {
  requestData: Record<string, unknown>
  target: TicketTarget | null
  requestTarget: RequestTarget | null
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

async function validateReplacementRequestData(input: {
  tx: Executor
  actor: Actor
  personId: string
  requestData: Record<string, unknown>
}): Promise<void> {
  const { tx, actor, personId, requestData } = input
  const oldMediaId = String(requestData.oldMediaId ?? '')
  const replacementMediaId = requestData.replacementMediaId
  if (typeof replacementMediaId === 'string') {
    const oldMediaAction =
      requestData.oldMediaAction === 'return' ? 'return' : 'retire'
    await assertValidReplacement({
      tx,
      actor,
      personId,
      ticketId: null,
      oldMediaId,
      replacementMediaId,
      oldMediaAction,
    })
    return
  }
  await assertValidReplacementRequest({ tx, actor, personId, oldMediaId })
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
        access.specialAccess,
      )
    }
  }
  if (type === 'replacement' && target?.kind === 'person') {
    await validateReplacementRequestData({
      tx,
      actor,
      personId: target.row.id,
      requestData,
    })
  }
  if (type === 'assignment') {
    await validateAssignmentRequest({ tx, actor, target, requestData })
  }
}

async function validateModificationLocation(input: {
  tx: Executor
  type: TicketCreateInput['type']
  requestData: Record<string, unknown>
  target: TicketTarget | null
}): Promise<void> {
  const { tx, type, requestData, target } = input
  if (type !== 'modification' || target?.kind !== 'person') return
  const buildingId =
    typeof requestData.buildingId === 'string'
      ? requestData.buildingId
      : target.row.building_id
  const baseFloorId =
    typeof requestData.baseFloorId === 'string'
      ? requestData.baseFloorId
      : target.row.base_floor_id
  if (
    buildingId === target.row.building_id &&
    baseFloorId === target.row.base_floor_id
  ) {
    return
  }
  await assertFloorInBuilding(tx, buildingId, baseFloorId)
}

export async function prepareTicketForCreate(input: {
  tx: Executor
  actor: Actor
  type: TicketCreateInput['type']
  targetPersonId?: string | null
  targetMediaId?: string | null
  requestData?: Record<string, unknown>
}): Promise<ValidatedTicketRequest> {
  const ticketInput: TicketCreateInput = {
    type: input.type,
    targetPersonId: input.targetPersonId,
    targetMediaId: input.targetMediaId,
    requestData: input.requestData,
  }
  const requestData = parseTicketRequestData(input.type, input.requestData)
  const { target, requestTarget } = await validateTicketTarget(
    input.tx,
    input.actor,
    ticketInput,
  )
  await validateTicketRequestRelations({
    tx: input.tx,
    actor: input.actor,
    type: input.type,
    requestData,
    target,
  })
  await validateModificationLocation({
    tx: input.tx,
    type: input.type,
    requestData,
    target,
  })
  return { requestData, target, requestTarget }
}
