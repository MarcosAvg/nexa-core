import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import {
  assignMediaInTransaction,
  requireMediaForActor,
} from '../media/assignments.js'
import { createAndAssignMediaInTransaction } from '../media/create-and-assign.js'
import { replacePersonAccessInTransaction } from '../personnel/access-actions.js'
import {
  createPersonnelRecord,
  updatePersonnelRecord,
} from '../personnel/actions.js'
import {
  personnelCreateSchema,
  personnelUpdateSchema,
} from '../personnel/schemas.js'
import type { TicketRow } from './repository.js'
import { parseAccessPayload, type ResolveTicketInput } from './schemas.js'

type AccessPayload = NonNullable<ReturnType<typeof parseAccessPayload>>
type MediaAssignmentInput = NonNullable<
  ResolveTicketInput['mediaAssignments']
>[number]

function requiredMediaTypes(access: AccessPayload | null): Set<string> {
  return new Set(
    (access?.floorAccess ?? [])
      .filter((group) => group.floorIds.length > 0)
      .map((group) => group.mediaTypeId),
  )
}

async function personFloorAccess(
  tx: Executor,
  personId: string,
): Promise<AccessPayload> {
  const result = await tx.execute(sql`
    select media_type_id, floor_id
    from public.person_floor_access
    where person_id = ${personId}
    order by media_type_id, floor_id
  `)
  const grouped = new Map<string, string[]>()
  for (const row of result.rows as Array<{
    media_type_id: string
    floor_id: string
  }>) {
    const floors = grouped.get(row.media_type_id) ?? []
    floors.push(row.floor_id)
    grouped.set(row.media_type_id, floors)
  }
  return {
    floorAccess: [...grouped].map(([mediaTypeId, floorIds]) => ({
      mediaTypeId,
      floorIds,
    })),
    specialAccessIds: [],
  }
}

async function activeMediaTypes(
  tx: Executor,
  personId: string,
): Promise<Set<string>> {
  const result = await tx.execute(sql`
    select distinct m.media_type_id
    from public.media_assignments ma
    join public.access_media m on m.id = ma.media_id
    where ma.person_id = ${personId} and ma.ended_at is null
  `)
  return new Set(
    (result.rows as Array<{ media_type_id: string }>).map(
      (row) => row.media_type_id,
    ),
  )
}

function validateMediaAssignments(input: {
  actor: Actor
  assignments: MediaAssignmentInput[]
  access: AccessPayload | null
}) {
  if (input.assignments.length === 0) return
  if (!input.actor.capabilities.includes('media.manage')) {
    throw new AppError(403, 'forbidden', 'No tienes permiso para esta acción')
  }
  const required = requiredMediaTypes(input.access)
  const seen = new Set<string>()
  for (const item of input.assignments) {
    if (seen.has(item.mediaTypeId)) {
      throw new AppError(
        422,
        'invalid_assignment',
        'Hay más de una asignación para el mismo tipo de medio',
      )
    }
    seen.add(item.mediaTypeId)
    if (Boolean(item.mediaId) === (item.newMediaIdentifier !== undefined)) {
      throw new AppError(
        422,
        'invalid_assignment',
        'Indica un solo medio para la asignación',
      )
    }
    if (!required.has(item.mediaTypeId)) {
      throw new AppError(
        422,
        'invalid_assignment',
        'El tipo de medio no corresponde a los accesos solicitados',
      )
    }
  }
}

async function assignCreationMedia(input: {
  tx: Executor
  actor: Actor
  ticket: TicketRow
  personId: string
  assignments: MediaAssignmentInput[]
}) {
  const results: Array<{
    mediaTypeId: string
    mediaId: string
    assignmentId: string
  }> = []
  for (const item of input.assignments) {
    if (item.mediaId) {
      const { media } = await requireMediaForActor(
        input.tx,
        input.actor,
        item.mediaId,
      )
      if (media.media_type_id !== item.mediaTypeId) {
        throw new AppError(
          422,
          'invalid_assignment',
          'El medio no corresponde al tipo solicitado',
        )
      }
      const assignment = await assignMediaInTransaction(input.tx, input.actor, {
        mediaId: media.id,
        personId: input.personId,
        ticketId: input.ticket.id,
      })
      results.push({
        mediaTypeId: item.mediaTypeId,
        mediaId: media.id,
        assignmentId: assignment.id,
      })
      continue
    }
    const result = await createAndAssignMediaInTransaction(
      input.tx,
      input.actor,
      {
        mediaTypeId: item.mediaTypeId,
        identifier: item.newMediaIdentifier?.trim() || null,
        personId: input.personId,
      },
      input.ticket.id,
    )
    results.push({
      mediaTypeId: item.mediaTypeId,
      mediaId: result.media.id,
      assignmentId: result.assignment.id,
    })
  }
  return results
}

async function resolveResolutionMedia(input: {
  tx: Executor
  actor: Actor
  ticket: TicketRow
  personId: string
  assignments: MediaAssignmentInput[]
  access: AccessPayload | null
  existingTypes?: Set<string>
}) {
  const mediaAssignments = await assignCreationMedia({
    tx: input.tx,
    actor: input.actor,
    ticket: input.ticket,
    personId: input.personId,
    assignments: input.assignments,
  })
  const covered = new Set(
    mediaAssignments.map((assignment) => assignment.mediaTypeId),
  )
  for (const id of input.existingTypes ?? []) covered.add(id)
  const unassignedMediaTypes = input.access
    ? [...requiredMediaTypes(input.access)].filter((id) => !covered.has(id))
    : []
  return { mediaAssignments, unassignedMediaTypes }
}

type PersonResolutionInput = {
  tx: Executor
  actor: Actor
  ticket: TicketRow
  input: ResolveTicketInput
}

export async function resolveCreation(input: PersonResolutionInput) {
  const { tx, actor, ticket } = input
  const data = personnelCreateSchema.parse(
    input.input.changes ?? ticket.request_data,
  )
  const access = data.access ?? parseAccessPayload(ticket.request_data)
  const assignments = input.input.mediaAssignments ?? []
  validateMediaAssignments({ actor, assignments, access })
  const created = await createPersonnelRecord({
    tx,
    actor,
    data,
    ticketId: ticket.id,
  })
  if (access) {
    await replacePersonAccessInTransaction({
      tx,
      actor,
      id: created.id,
      input: access,
      ticketId: ticket.id,
    })
  }
  const { mediaAssignments, unassignedMediaTypes } =
    await resolveResolutionMedia({
      tx,
      actor,
      ticket,
      personId: created.id,
      assignments,
      access,
    })
  return {
    personId: created.id,
    ...(access ? { access } : {}),
    ...(mediaAssignments.length > 0 ? { mediaAssignments } : {}),
    ...(unassignedMediaTypes.length > 0 ? { unassignedMediaTypes } : {}),
  }
}

function modificationAccess(
  input: PersonResolutionInput,
  parsed: ReturnType<typeof personnelUpdateSchema.parse>,
): AccessPayload | null {
  return (
    input.input.access ??
    parsed.access ??
    parseAccessPayload(input.ticket.request_data)
  )
}

export async function resolveModificationTicket(
  input: PersonResolutionInput & { personId: string },
) {
  const { tx, actor, ticket, personId } = input
  const parsed = personnelUpdateSchema.parse(
    input.input.changes ?? ticket.request_data,
  )
  const access = modificationAccess(input, parsed)
  const assignments = input.input.mediaAssignments ?? []
  const mediaAccess = access ?? (await personFloorAccess(tx, personId))
  validateMediaAssignments({ actor, assignments, access: mediaAccess })
  const data = { ...parsed }
  delete data.access
  const hasData = Object.keys(data).length > 0
  if (hasData) {
    await updatePersonnelRecord({
      tx,
      actor,
      id: personId,
      data,
      ticketId: ticket.id,
    })
  }
  if (access) {
    await replacePersonAccessInTransaction({
      tx,
      actor,
      id: personId,
      input: access,
      ticketId: ticket.id,
    })
  }
  const { mediaAssignments, unassignedMediaTypes } =
    await resolveResolutionMedia({
      tx,
      actor,
      ticket,
      personId,
      assignments,
      access: mediaAccess,
      existingTypes: await activeMediaTypes(tx, personId),
    })
  return {
    ...(hasData ? { changes: data } : {}),
    ...(access ? { access } : {}),
    ...(mediaAssignments.length > 0 ? { mediaAssignments } : {}),
    ...(unassignedMediaTypes.length > 0 ? { unassignedMediaTypes } : {}),
  }
}
