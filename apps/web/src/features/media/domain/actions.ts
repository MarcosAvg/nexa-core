export type MediaActionKey =
  'edit' | 'permissions' | 'assign' | 'responsiva' | 'return' | 'retire'

export type MediaActionState = {
  status: string
  hasActiveAssignment: boolean
  isDelivered: boolean
  canManage: boolean
}

export function primaryMediaAction(
  state: MediaActionState,
): MediaActionKey | null {
  if (!state.canManage) return null
  if (state.status === 'available') return 'assign'
  if (state.hasActiveAssignment && !state.isDelivered) return 'responsiva'
  return 'edit'
}

export function secondaryMediaActions(
  state: MediaActionState,
  primary: MediaActionKey | null,
): MediaActionKey[] {
  if (!state.canManage) return []
  const actions: MediaActionKey[] = []
  if (primary !== 'edit') actions.push('edit')
  if (state.status !== 'retired') actions.push('permissions')
  if (state.hasActiveAssignment) actions.push('return')
  if (state.status !== 'retired') actions.push('retire')
  return actions
}
