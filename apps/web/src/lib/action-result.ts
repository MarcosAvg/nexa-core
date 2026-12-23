import { z } from 'zod'

export type ActionOutcome<T> =
  { kind: 'direct'; data: T } | { kind: 'ticket'; ticketId: string }

const ticketResponseSchema = z.object({
  result: z.literal('ticket'),
  ticket: z.object({ id: z.string() }),
})

export function parseTicketResponseId(data: unknown): string {
  return ticketResponseSchema.parse(data).ticket.id
}

export function parseActionOutcome<T>(
  data: unknown,
  parseDirect: (value: unknown) => T,
): ActionOutcome<T> {
  const ticket = ticketResponseSchema.safeParse(data)
  if (ticket.success) {
    return { kind: 'ticket', ticketId: ticket.data.ticket.id }
  }
  return { kind: 'direct', data: parseDirect(data) }
}
