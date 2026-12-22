import { describe, expect, it } from 'vitest'

import { auditPageSchema, auditSearchSchema } from './schemas'

describe('esquemas de auditoría', () => {
  it('normaliza filtros inválidos y conserva los válidos', () => {
    expect(auditSearchSchema.parse({})).toMatchObject({
      page: 1,
      entityType: '',
      entityId: '',
      actorId: '',
      from: '',
      to: '',
    })
    expect(
      auditSearchSchema.parse({
        page: '2',
        entityType: ' ticket ',
        entityId: 'ticket-1',
        actorId: 'user-1',
        from: '2026-01-01',
        to: '2026-01-31',
      }),
    ).toMatchObject({
      page: 2,
      entityType: 'ticket',
      entityId: 'ticket-1',
      actorId: 'user-1',
      from: '2026-01-01',
      to: '2026-01-31',
    })
  })

  it('lee la página de eventos con datos arbitrarios', () => {
    const parsed = auditPageSchema.parse({
      items: [
        {
          id: 12,
          actorId: 'user-1',
          entityType: 'ticket',
          entityId: 'ticket-1',
          action: 'resolved',
          data: { outcome: 'updated' },
          ticketId: 'ticket-1',
          inventoryActionId: null,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
    })
    expect(parsed.items[0]?.data).toEqual({ outcome: 'updated' })
  })
})
