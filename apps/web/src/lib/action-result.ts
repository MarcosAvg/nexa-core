import { z } from 'zod'

export type DuplicateTicket = {
  id: string
  status: string
  createdAt: string
}

export type TicketCreated = {
  ticketId: string
  duplicates: DuplicateTicket[]
}

export type ActionOutcome<T> =
  { kind: 'direct'; data: T } | ({ kind: 'ticket' } & TicketCreated)

const duplicateTicketSchema = z.object({
  id: z.string(),
  status: z.string(),
  createdAt: z.string(),
})

const ticketResponseSchema = z.object({
  result: z.literal('ticket'),
  ticket: z.object({ id: z.string() }),
  duplicates: z.array(duplicateTicketSchema).default([]),
})

export function parseCreatedTicket(data: unknown): TicketCreated {
  const parsed = ticketResponseSchema.parse(data)
  return {
    ticketId: parsed.ticket.id,
    duplicates: parsed.duplicates,
  }
}

export function parseTicketResponseId(data: unknown): string {
  return parseCreatedTicket(data).ticketId
}

export function parseActionOutcome<T>(
  data: unknown,
  parseDirect: (value: unknown) => T,
): ActionOutcome<T> {
  const ticket = ticketResponseSchema.safeParse(data)
  if (ticket.success) {
    return {
      kind: 'ticket',
      ticketId: ticket.data.ticket.id,
      duplicates: ticket.data.duplicates,
    }
  }
  return { kind: 'direct', data: parseDirect(data) }
}
