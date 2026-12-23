import { sql } from 'drizzle-orm'

import { validatePersonAccess } from '../access/nodes.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  personnelInScope,
  type Scope,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { loadMediaRow } from '../media/inventory.js'
import { replaceMediaSchema } from '../media/schemas.js'
import { assertValidReplacement } from '../media/replacement.js'
import { loadPersonnelRow, personScopeTarget } from '../personnel/repository.js'
import { applyTicketResolution } from './actions.js'
import { loadDetail, type TicketDetailDto } from './detail.js'
import {
  loadTicketRow,
  requireTicketAccess,
  targetMatchesScope,
  type TicketTarget,
} from './repository.js'
import type { ResolveTicketInput, TicketCreateInput } from './schemas.js'
import { resolveTicketOutcome } from './outcomes.js'
import { parseAccessModification, parseTicketRequestData } from './schemas.js'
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
    ['modification', 'termination', 'block', 'replacement'].includes(input.type)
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
  if (type === 'modification') {
    const access = parseAccessModification(requestData)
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
}

async function findDuplicateTickets(
  tx: Executor,
  input: TicketCreateInput,
  requestData: Record<string, unknown>,
): Promise<DuplicateTicket[]> {
  const activeStatuses = sql`('open', 'in_progress', 'paused')`
  let condition: ReturnType<typeof sql>
  if (input.type === 'creation') {
    const firstName = String(requestData.firstName ?? '')
    const lastName = String(requestData.lastName ?? '')
    const email =
      typeof requestData.email === 'string'
        ? requestData.email.trim().toLowerCase()
        : ''
    condition = email
      ? sql`lower(t.request_data->>'email') = ${email}`
      : sql`lower(t.request_data->>'firstName') = lower(${firstName})
          and lower(t.request_data->>'lastName') = lower(${lastName})`
  } else if (input.targetPersonId) {
    condition = sql`t.target_person_id = ${input.targetPersonId}`
  } else {
    condition = sql`t.target_media_id = ${input.targetMediaId ?? null}`
  }
  const rows = await tx.execute(sql`
    select t.id, t.status, t.created_at
    from public.tickets t
    where t.type = ${input.type}
      and t.status in ${activeStatuses}
      and ${condition}
    order by t.created_at, t.id
  `)
  return (
    rows.rows as { id: string; status: string; created_at: Date | string }[]
  ).map((row) => ({
    id: row.id,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
  }))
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

export async function resolveTicket(
  db: Database,
  actor: Actor,
  id: string,
  input: ResolveTicketInput,
): Promise<TicketDetailDto> {
  return db.transaction(async (tx) => {
    const ticket = await loadTicketRow(tx, id)
    const { target } = await requireTicketAccess(tx, actor, ticket, true)
    assertCanAttendTicket(actor, ticket.type)
    if (ticket.attending_by && ticket.attending_by !== actor.id) {
      throw new AppError(
        403,
        'forbidden',
        'El tiquet está en atención por otra cuenta',
      )
    }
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
    const resolutionData = input.note
      ? { ...applied, note: input.note }
      : applied
    await tx.execute(sql`
      update public.tickets
      set
        status = 'resolved',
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
  })
}
