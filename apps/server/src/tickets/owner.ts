import { sql } from 'drizzle-orm'

import { loadActorById } from '../auth/actor.js'
import type { Actor } from '../auth/authorization.js'
import { loadScope } from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import {
  loadTicketTarget,
  targetMatchesScope,
  type TicketRow,
} from './repository.js'
import { canAttendTicket } from './shared.js'

export async function attendingOwnerEligible(
  db: Executor,
  ticket: TicketRow,
): Promise<boolean> {
  if (!ticket.attending_by) return true
  const owner = await loadActorById(db, ticket.attending_by)
  if (!owner) return false
  const active = await db.execute(sql`
    select is_active from public.users where id = ${ticket.attending_by} limit 1
  `)
  const row = active.rows[0] as { is_active: boolean } | undefined
  if (!row?.is_active) return false
  if (!canAttendTicket(owner, ticket.type)) return false
  const scope = await loadScope(db, owner)
  const target = await loadTicketTarget(db, ticket)
  return targetMatchesScope(scope, target)
}

export async function takeOverIfOwnerIneligible(
  db: Executor,
  actor: Actor,
  ticket: TicketRow,
): Promise<boolean> {
  if (!ticket.attending_by || ticket.attending_by === actor.id) return false
  if (await attendingOwnerEligible(db, ticket)) {
    throw new AppError(
      403,
      'forbidden',
      'El tiquet está en atención por otra cuenta',
    )
  }
  return true
}
