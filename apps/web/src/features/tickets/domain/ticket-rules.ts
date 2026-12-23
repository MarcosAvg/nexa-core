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
}

export const ticketOutcomeLabel = (outcome: string | null): string =>
  outcome ? (OUTCOME_LABELS[outcome] ?? outcome) : ''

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
