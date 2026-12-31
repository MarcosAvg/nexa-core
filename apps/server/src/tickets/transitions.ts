import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { loadDetail, type TicketDetailDto } from './detail.js'
import { takeOverIfOwnerIneligible } from './owner.js'
import {
  loadTicketRow,
  loadTicketTarget,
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
  if (
    ticket.type !== 'creation' &&
    !ticket.target_person_id &&
    !ticket.target_media_id
  ) {
    return null
  }
  return loadTicketTarget(tx, ticket)
}

function assertTransitionAllowed(
  ticket: TicketRow,
  actor: Actor,
  action: TransitionAction,
): void {
  if (action === 'cancel' && ticket.requester_id !== actor.id) {
    throw new AppError(403, 'forbidden', 'Solo el solicitante puede cancelar')
  }
  if (action !== 'cancel') assertCanAttendTicket(actor, ticket.type)
}

async function applyTransitionUpdate(input: {
  tx: Executor
  actor: Actor
  transition: TransitionInput
  to: string
  reason: string | null
  takeOver: boolean
}): Promise<void> {
  const { tx, actor, transition, to, reason, takeOver } = input
  await tx.execute(sql`
    update public.tickets
    set
      status = ${to},
      attending_by = case
        when ${transition.action === 'start' || takeOver} then ${actor.id}::uuid
        else attending_by
      end,
      pause_reason = case
        when ${transition.action === 'pause'} then ${reason}::text
        when ${transition.action === 'resume'} then null
        else pause_reason
      end,
      rejection_reason = case
        when ${transition.action === 'reject'} then ${reason}::text
        else rejection_reason
      end
    where id = ${transition.id}
  `)
}

async function notifyTransition(input: {
  tx: Executor
  actor: Actor
  ticket: TicketRow
  action: TransitionAction
  to: string
}): Promise<void> {
  const { tx, actor, ticket, action, to } = input
  if (action !== 'cancel') {
    await notifyRequester(tx, ticket, `ticket.${to}`)
    return
  }
  const target = await targetForNotify(tx, ticket)
  await notifyResolvers({
    tx,
    actor,
    ticketId: ticket.id,
    ticketType: ticket.type,
    eventType: 'ticket.cancelled',
    matches: (scope) => (target ? targetMatchesScope(scope, target) : false),
  })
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
    assertTransitionAllowed(ticket, actor, input.action)
    const takesOver =
      input.action === 'pause' ||
      input.action === 'resume' ||
      input.action === 'reject'
    const takeOver = takesOver
      ? await takeOverIfOwnerIneligible(tx, actor, ticket)
      : false
    const rule = TRANSITION_RULES[input.action]
    if (!rule.from.includes(ticket.status)) {
      throw new AppError(409, 'invalid_transition', 'Transición no permitida')
    }
    const reason = input.reason ?? null
    await applyTransitionUpdate({
      tx,
      actor,
      transition: input,
      to: rule.to,
      reason,
      takeOver,
    })
    await auditTicket({
      tx,
      actor,
      ticketId: input.id,
      action: input.action,
      data: reason ? { reason } : {},
    })
    await notifyTransition({
      tx,
      actor,
      ticket,
      action: input.action,
      to: rule.to,
    })
    return loadDetail(tx, await loadTicketRow(tx, input.id))
  })
}
