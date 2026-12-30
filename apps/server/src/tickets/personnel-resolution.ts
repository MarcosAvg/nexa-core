import type { Actor } from '../auth/authorization.js'
import type { Executor } from '../db/client.js'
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
  return { personId: created.id }
}

export async function resolveModificationTicket(
  input: PersonResolutionInput & { personId: string },
) {
  const { tx, actor, ticket, personId } = input
  const parsed = personnelUpdateSchema.parse(
    input.input.changes ?? ticket.request_data,
  )
  const access =
    input.input.access ??
    parsed.access ??
    parseAccessPayload(ticket.request_data)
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
  return {
    ...(hasData ? { changes: data } : {}),
    ...(access ? { access } : {}),
  }
}
