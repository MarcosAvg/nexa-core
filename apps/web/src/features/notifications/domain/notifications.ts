const eventLabels: Record<string, string> = {
  'ticket.created': 'Tiquet nuevo',
  'ticket.in_progress': 'Tiquet en atención',
  'ticket.paused': 'Tiquet pausado',
  'ticket.resumed': 'Tiquet reanudado',
  'ticket.resolved': 'Tiquet resuelto',
  'ticket.rejected': 'Tiquet rechazado',
  'ticket.cancelled': 'Tiquet cancelado',
  'ticket.commented': 'Nuevo comentario en tiquet',
  'ticket.attachment_added': 'Nuevo adjunto en tiquet',
  'media.changed': 'Cambio en medio de acceso',
  'account.updated': 'Cambio en tu cuenta',
  'personnel.changed': 'Cambio en personal',
  'responsiva.registered': 'Responsiva registrada',
}

export const notificationEventLabel = (eventType: string): string =>
  eventLabels[eventType] ?? eventType

export type NotificationLink =
  | { kind: 'ticket'; id: string }
  | { kind: 'media'; id: string }
  | { kind: 'personnel'; id: string }

export function notificationLink(input: {
  ticketId: string | null
  resourceType: string | null
  resourceId: string | null
}): NotificationLink | null {
  if (input.ticketId) return { kind: 'ticket', id: input.ticketId }
  if (!input.resourceId) return null
  if (input.resourceType === 'access_media') {
    return { kind: 'media', id: input.resourceId }
  }
  if (input.resourceType === 'personnel') {
    return { kind: 'personnel', id: input.resourceId }
  }
  return null
}

export const formatNotificationDate = (value: string): string =>
  new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
