export type PendingDeliveryAction = 'program' | 'responsiva' | 'deliver'

export const pendingDeliveryActionLabels: Record<
  PendingDeliveryAction,
  string
> = {
  program: 'Programar',
  responsiva: 'Responsiva',
  deliver: 'Entregar',
}

export function nextDeliveryAction(item: {
  requiresProgramming: boolean
  requiresResponsiva: boolean
  programmedAt: string | null
}): PendingDeliveryAction {
  if (item.requiresProgramming && item.programmedAt === null) return 'program'
  if (item.requiresResponsiva) return 'responsiva'
  return 'deliver'
}
