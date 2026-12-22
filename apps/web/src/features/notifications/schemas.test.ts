import { describe, expect, it } from 'vitest'

import { notificationPageSchema, notificationSearchSchema } from './schemas'

describe('esquemas de notificaciones', () => {
  it('normaliza filtros de búsqueda inválidos', () => {
    expect(notificationSearchSchema.parse({})).toMatchObject({
      page: 1,
      unread: '',
    })
    expect(
      notificationSearchSchema.parse({ page: '3', unread: 'true' }),
    ).toMatchObject({ page: 3, unread: 'true' })
    expect(notificationSearchSchema.parse({ unread: 'otro' }).unread).toBe('')
  })

  it('lee la página con su contador de no leídas', () => {
    const parsed = notificationPageSchema.parse({
      items: [
        {
          id: 'notification-1',
          eventType: 'ticket.created',
          resourceType: 'ticket',
          resourceId: 'ticket-1',
          ticketId: 'ticket-1',
          readAt: null,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
      unreadCount: 1,
    })
    expect(parsed.items).toHaveLength(1)
    expect(parsed.unreadCount).toBe(1)
  })
})
