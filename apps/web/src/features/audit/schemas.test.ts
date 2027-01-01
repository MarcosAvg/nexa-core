import { describe, expect, it } from 'vitest'

import {
  auditOptionsSchema,
  auditPageSchema,
  auditSearchSchema,
} from './schemas'

describe('esquemas de auditoría', () => {
  it('normaliza filtros inválidos y conserva los válidos', () => {
    expect(auditSearchSchema.parse({})).toMatchObject({
      page: 1,
      q: '',
      entityType: [],
      entityId: '',
      actorId: [],
      action: [],
      hasTicket: [],
      from: '',
      to: '',
    })
    expect(
      auditSearchSchema.parse({
        page: '2',
        q: ' Juan ',
        entityType: ' ticket, personnel ',
        entityId: 'ticket-1',
        actorId: 'user-1,user-2',
        action: 'resolved,updated',
        hasTicket: 'true',
        from: '2026-01-01',
        to: '2026-01-31',
      }),
    ).toMatchObject({
      page: 2,
      q: 'Juan',
      entityType: ['ticket', 'personnel'],
      entityId: 'ticket-1',
      actorId: ['user-1', 'user-2'],
      action: ['resolved', 'updated'],
      hasTicket: ['true'],
      from: '2026-01-01',
      to: '2026-01-31',
    })
    expect(auditSearchSchema.parse({ hasTicket: 'otro' }).hasTicket).toEqual([])
  })
})

describe('página de eventos de auditoría', () => {
  it('lee la página de eventos con datos arbitrarios', () => {
    const parsed = auditPageSchema.parse({
      items: [
        {
          id: 12,
          actorId: 'user-1',
          actorName: 'Ana Pérez',
          actorEmail: 'ana@example.com',
          entityType: 'ticket',
          entityId: 'ticket-1',
          entityLabel: null,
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
    expect(parsed.items[0]?.actorName).toBe('Ana Pérez')
  })
})

describe('opciones de filtro de auditoría', () => {
  it('lee actores y tipos de entidad', () => {
    expect(
      auditOptionsSchema.parse({
        actors: [
          {
            id: 'user-1',
            fullName: 'Ana Pérez',
            email: 'ana@example.com',
          },
        ],
        entityTypes: ['personnel', 'ticket'],
        actions: ['created', 'resolved'],
      }),
    ).toMatchObject({
      entityTypes: ['personnel', 'ticket'],
      actions: ['created', 'resolved'],
    })
  })
})
