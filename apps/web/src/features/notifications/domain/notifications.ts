const eventLabels: Record<string, string> = {
  'ticket.created': 'Tiquete nuevo',
  'ticket.in_progress': 'Tiquete en atención',
  'ticket.paused': 'Tiquete pausado',
  'ticket.resumed': 'Tiquete reanudado',
  'ticket.resolved': 'Tiquete resuelto',
  'ticket.rejected': 'Tiquete rechazado',
  'ticket.cancelled': 'Tiquete cancelado',
  'ticket.commented': 'Nuevo comentario en tiquete',
  'ticket.attachment_added': 'Nuevo adjunto en tiquete',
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
