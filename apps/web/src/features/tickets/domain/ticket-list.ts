import type { Ticket } from '../schemas'
import { ticketAge } from './age'
import { formatDateTime } from './labels'
import { ticketOutcomeLabel } from './ticket-rules'

type TargetTicket = Pick<Ticket, 'type' | 'targetName'>

type TargetKindTicket = Pick<
  Ticket,
  'type' | 'targetPersonId' | 'targetMediaId'
>

type StatusTicket = Pick<Ticket, 'status' | 'createdAt' | 'updatedAt'>

type ClosureTicket = Pick<
  Ticket,
  'resolutionOutcome' | 'pauseReason' | 'rejectionReason'
>

export type TicketClosure = {
  kind: 'outcome' | 'reason'
  text: string
}

export function ticketTargetLabel(ticket: TargetTicket): string {
  if (ticket.type === 'creation') return 'Nuevo registro'
  return ticket.targetName ?? '—'
}

export function ticketTargetKind(ticket: TargetKindTicket): string | null {
  if (ticket.type === 'creation') return null
  if (ticket.targetPersonId) return 'Persona'
  if (ticket.targetMediaId) return 'Medio'
  return null
}

export function ticketStatusDetail(
  ticket: StatusTicket,
  nowMs: number = Date.now(),
): string {
  const age = ticketAge(ticket, nowMs)
  if (age) return age
  return `Actualizado ${formatDateTime(ticket.updatedAt)}`
}

export function ticketClosure(ticket: ClosureTicket): TicketClosure | null {
  if (ticket.resolutionOutcome) {
    return {
      kind: 'outcome',
      text: ticketOutcomeLabel(ticket.resolutionOutcome),
    }
  }
  if (ticket.pauseReason) {
    return { kind: 'reason', text: `Pausa: ${ticket.pauseReason}` }
  }
  if (ticket.rejectionReason) {
    return { kind: 'reason', text: `Rechazo: ${ticket.rejectionReason}` }
  }
  return null
}
