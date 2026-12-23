import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { loadMediaRow } from '../media/inventory.js'
import { loadPersonnelRow } from '../personnel/repository.js'
import { loadDetail, type TicketDetailDto } from './detail.js'
import {
  loadTicketRow,
  requireTicketAccess,
  targetMatchesScope,
  type TicketRow,
  type TicketTarget,
} from './repository.js'
import {
  assertCanAttendTicket,
  auditTicket,
  notifyRequester,
  notifyResolvers,
} from './shared.js'

type TransitionAction = 'start' | 'pause' | 'resume' | 'reject' | 'cancel'

const TRANSITION_RULES: Record<
  TransitionAction,
  { from: string[]; to: string }
> = {
  start: { from: ['open'], to: 'in_progress' },
  pause: { from: ['in_progress'], to: 'paused' },
  resume: { from: ['paused'], to: 'in_progress' },
  reject: { from: ['open', 'in_progress', 'paused'], to: 'rejected' },
  cancel: { from: ['open', 'in_progress', 'paused'], to: 'cancelled' },
}

async function targetForNotify(
  tx: Executor,
  ticket: TicketRow,
): Promise<TicketTarget | null> {
  if (ticket.type === 'creation') return null
  if (ticket.target_person_id) {
    return {
      kind: 'person',
      row: await loadPersonnelRow(tx, ticket.target_person_id),
    }
  }
  if (ticket.target_media_id) {
    return {
      kind: 'media',
      row: await loadMediaRow(tx, ticket.target_media_id),
    }
  }
  return null
}

type TransitionInput = {
  id: string
  action: TransitionAction
  reason?: string
}

export async function transitionTicket(
  db: Database,
  actor: Actor,
  input: TransitionInput,
): Promise<TicketDetailDto> {
  return db.transaction(async (tx) => {
    const ticket = await loadTicketRow(tx, input.id)
    await requireTicketAccess(tx, actor, ticket, input.action !== 'cancel')
    if (input.action === 'cancel' && ticket.requester_id !== actor.id) {
      throw new AppError(403, 'forbidden', 'Solo el solicitante puede cancelar')
    }
    if (input.action !== 'cancel') assertCanAttendTicket(actor, ticket.type)
    const rule = TRANSITION_RULES[input.action]
    if (!rule.from.includes(ticket.status)) {
      throw new AppError(409, 'invalid_transition', 'Transición no permitida')
    }
    const reason = input.reason ?? null
    await tx.execute(sql`
      update public.tickets
      set
        status = ${rule.to},
        pause_reason = case
          when ${input.action === 'pause'} then ${reason}::text
          when ${input.action === 'resume'} then null
          else pause_reason
        end,
        rejection_reason = case
          when ${input.action === 'reject'} then ${reason}::text
          else rejection_reason
        end
      where id = ${input.id}
    `)
    await auditTicket({
      tx,
      actor,
      ticketId: input.id,
      action: input.action,
      data: reason ? { reason } : {},
    })
    if (input.action === 'cancel') {
      const target = await targetForNotify(tx, ticket)
      await notifyResolvers({
        tx,
        actor,
        ticketId: ticket.id,
        eventType: 'ticket.cancelled',
        matches: (scope) => (target ? targetMatchesScope(scope, target) : true),
      })
    } else {
      await notifyRequester(tx, ticket, `ticket.${rule.to}`)
    }
    return loadDetail(tx, await loadTicketRow(tx, input.id))
  })
}
