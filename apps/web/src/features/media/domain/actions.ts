export type MediaActionKey =
  | 'edit'
  | 'assign'
  | 'responsiva'
  | 'program'
  | 'deliver'
  | 'return'
  | 'replace'
  | 'report'

export type MediaActionState = {
  status: string
  hasActiveAssignment: boolean
  isDelivered: boolean
  isProgrammed: boolean
  requiresProgramming: boolean
  requiresResponsiva: boolean
  canManage: boolean
  canReplace: boolean
  canReport: boolean
}

export function primaryMediaAction(
  state: MediaActionState,
): MediaActionKey | null {
  if (!state.canManage) return null
  if (state.status === 'available') return 'assign'
  if (state.hasActiveAssignment && !state.isDelivered) {
    if (state.requiresProgramming && !state.isProgrammed) return 'program'
    return state.requiresResponsiva ? 'responsiva' : 'deliver'
  }
  return 'edit'
}

export function secondaryMediaActions(
  state: MediaActionState,
  primary: MediaActionKey | null,
): MediaActionKey[] {
  const actions: MediaActionKey[] = []
  if (state.canManage) {
    if (primary !== 'edit') actions.push('edit')
    if (state.hasActiveAssignment) actions.push('return')
  }
  if (state.hasActiveAssignment && state.canReplace) actions.push('replace')
  if (state.canReport && state.status !== 'retired') actions.push('report')
  return actions
}
