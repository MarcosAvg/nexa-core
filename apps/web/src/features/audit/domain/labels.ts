const auditActionLabels: Record<string, string> = {
  created: 'Creó',
  updated: 'Actualizó',
  deleted: 'Eliminó',
  purged: 'Purgó',
  resolved: 'Resolvió',
  rejected: 'Rechazó',
  cancelled: 'Canceló',
  paused: 'Pausó',
  resumed: 'Reanudó',
  started: 'Inició atención de',
  blocked: 'Bloqueó',
  unblocked: 'Desbloqueó',
  terminated: 'Dio de baja',
  reactivated: 'Reactivó',
  repaired: 'Reparó',
  commented: 'Comentó',
  registered: 'Registró',
  assigned: 'Asignó',
  returned: 'Devolvió',
  scope_updated: 'Actualizó el alcance de',
  background_updated: 'Actualizó el fondo de',
  background_removed: 'Quitó el fondo de',
  reordered: 'Reordenó',
  replacement: 'Repuso',
  programmed: 'Programó',
  delivered: 'Entregó',
  retired: 'Retiró',
  revoked: 'Revocó',
  revoked_automatically: 'Revocó automáticamente',
  executed: 'Ejecutó',
}

export const auditActionLabel = (action: string): string =>
  auditActionLabels[action] ?? 'Modificó'

export const formatAuditDate = (value: string): string =>
  new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
