import { formatDuration } from './timeline'

type AgeTicket = {
  status: string
  createdAt: string
  updatedAt: string
}

const ACTIVE = new Set(['open', 'in_progress', 'paused'])

export function ticketAge(
  ticket: AgeTicket,
  nowMs: number = Date.now(),
): string | null {
  if (!ACTIVE.has(ticket.status)) return null
  const reference =
    ticket.status === 'open' ? ticket.createdAt : ticket.updatedAt
  const elapsed = Math.max(0, (nowMs - Date.parse(reference)) / 1000)
  const prefix =
    ticket.status === 'open'
      ? 'Abierto'
      : ticket.status === 'paused'
        ? 'Pausado'
        : 'En atención'
  return `${prefix} hace ${formatDuration(elapsed)}`
}
