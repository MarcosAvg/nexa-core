export const TICKET_TYPES = [
  'creation',
  'modification',
  'termination',
  'block',
  'failure_report',
  'replacement',
  'assignment',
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
  if (
    [
      'modification',
      'termination',
      'block',
      'replacement',
      'assignment',
    ].includes(type)
  ) {
    return 'person'
  }
  return 'media'
}

export const FAILURE_OUTCOMES = [
  { value: 'repaired', label: 'Falla reparada' },
  { value: 'no_change', label: 'Sin cambio' },
  { value: 'replaced', label: 'Medio repuesto' },
] as const

const OUTCOME_LABELS: Record<string, string> = {
  created: 'Persona creada',
  updated: 'Información actualizada',
  blocked: 'Persona bloqueada',
  terminated: 'Persona dada de baja',
  repaired: 'Falla reparada',
  no_change: 'Sin cambio',
  replaced: 'Medio repuesto',
  assigned: 'Medio asignado',
}

export const ticketOutcomeLabel = (outcome: string | null): string =>
  outcome ? (OUTCOME_LABELS[outcome] ?? outcome) : ''

const ACTIVE_STATUSES: string[] = ['open', 'in_progress', 'paused']

export const canCancelTicket = (
  status: string,
  requesterId: string,
  actorId: string | undefined,
): boolean => ACTIVE_STATUSES.includes(status) && actorId === requesterId

export const canManageTicket = (input: {
  status: string
  attendingById: string | null
  attendingOwnerEligible: boolean
  canAttend: boolean
  userId: string | undefined
}): boolean => {
  const { status, attendingById, attendingOwnerEligible, canAttend, userId } =
    input
  if (!canAttend) return false
  if (!ACTIVE_STATUSES.includes(status)) return false
  if (status === 'open') return true
  if (attendingById === userId) return true
  return !attendingOwnerEligible
}

export const canResolveWithoutChange = (ticket: {
  type: string
  warnings: string[]
}): boolean => ticket.type !== 'failure_report' && ticket.warnings.length > 0

export const ticketRequiredCapability = (
  type: TicketType,
): 'personnel.manage' | 'media.manage' =>
  type === 'failure_report' || type === 'replacement' || type === 'assignment'
    ? 'media.manage'
    : 'personnel.manage'

type TicketParticipants = {
  requesterId: string
  requesterName: string
  attendingById: string | null
  attendingByName: string | null
}

export const commentAuthorLabel = (
  ticket: TicketParticipants,
  authorId: string,
): string => {
  if (authorId === ticket.requesterId) return ticket.requesterName
  if (authorId === ticket.attendingById && ticket.attendingByName) {
    return ticket.attendingByName
  }
  return authorId
}
