import { describe, expect, it } from 'vitest'

import { notificationEventLabel, notificationLink } from './notifications'

describe('notificaciones', () => {
  it('resuelve el destino del recurso relacionado', () => {
    expect(
      notificationLink({
        ticketId: 'ticket-1',
        resourceType: 'access_media',
        resourceId: 'media-1',
      }),
    ).toEqual({ kind: 'ticket', id: 'ticket-1' })
    expect(
      notificationLink({
        ticketId: null,
        resourceType: 'access_media',
        resourceId: 'media-1',
      }),
    ).toEqual({ kind: 'media', id: 'media-1' })
    expect(
      notificationLink({
        ticketId: null,
        resourceType: 'personnel',
        resourceId: 'person-1',
      }),
    ).toEqual({ kind: 'personnel', id: 'person-1' })
    expect(
      notificationLink({
        ticketId: null,
        resourceType: 'user',
        resourceId: 'user-1',
      }),
    ).toBeNull()
  })

  it('traduce eventos conocidos y conserva los desconocidos', () => {
    expect(notificationEventLabel('ticket.created')).toBe('Tiquete nuevo')
    expect(notificationEventLabel('evento.desconocido')).toBe(
      'evento.desconocido',
    )
  })
})
