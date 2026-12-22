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
  started: 'Inició atención',
  blocked: 'Bloqueó',
  unblocked: 'Desbloqueó',
  terminated: 'Dio de baja',
  reactivated: 'Reactivó',
  repaired: 'Reparó',
  commented: 'Comentó',
  attachment_added: 'Agregó adjunto',
  registered: 'Registró',
  assigned: 'Asignó',
  returned: 'Devolvió',
}

export const auditActionLabel = (action: string): string =>
  auditActionLabels[action] ?? action

export const formatAuditDate = (value: string): string =>
  new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
