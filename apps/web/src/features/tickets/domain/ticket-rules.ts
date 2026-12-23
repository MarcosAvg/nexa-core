export const TICKET_TYPES = [
  'creation',
  'modification',
  'termination',
  'block',
  'failure_report',
  'replacement',
] as const

export const TICKET_STATUSES = [
  'open',
  'in_progress',
  'paused',
  'resolved',
  'rejected',
  'cancelled',
] as const

export type TicketType = (typeof TICKET_TYPES)[number]
export type TargetKind = 'creation' | 'person' | 'media'

export const targetKindForType = (type: TicketType): TargetKind => {
  if (type === 'creation') return 'creation'
  if (['modification', 'termination', 'block', 'replacement'].includes(type)) {
    return 'person'
  }
  return 'media'
}

const DEFAULT_OUTCOMES: Record<TicketType, string> = {
  creation: 'created',
  modification: 'updated',
  termination: 'terminated',
  block: 'blocked',
  failure_report: 'repaired',
  replacement: 'replaced',
}

export const defaultOutcome = (type: TicketType): string =>
  DEFAULT_OUTCOMES[type]

const ACTIVE_STATUSES: string[] = ['open', 'in_progress', 'paused']

export const canCancelTicket = (
  status: string,
  requesterId: string,
  actorId: string | undefined,
): boolean => ACTIVE_STATUSES.includes(status) && actorId === requesterId

export const ticketRequiredCapability = (
  type: TicketType,
): 'personnel.manage' | 'media.manage' =>
  type === 'failure_report' || type === 'replacement'
    ? 'media.manage'
    : 'personnel.manage'
