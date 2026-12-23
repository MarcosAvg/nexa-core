import { describe, expect, it } from 'vitest'

import { ticketAge } from './age'

const now = Date.parse('2026-01-02T12:00:00.000Z')

describe('antigüedad de tiquets', () => {
  it('usa creación para abiertos y última transición para pausados', () => {
    expect(
      ticketAge(
        {
          status: 'open',
          createdAt: '2026-01-02T10:00:00.000Z',
          updatedAt: '2026-01-02T11:50:00.000Z',
        },
        now,
      ),
    ).toBe('Abierto hace 2 h')
    expect(
      ticketAge(
        {
          status: 'paused',
          createdAt: '2026-01-01T10:00:00.000Z',
          updatedAt: '2026-01-02T11:00:00.000Z',
        },
        now,
      ),
    ).toBe('Pausado hace 1 h')
  })

  it('omite estados terminales', () => {
    expect(
      ticketAge(
        {
          status: 'resolved',
          createdAt: '2026-01-01T10:00:00.000Z',
          updatedAt: '2026-01-02T11:00:00.000Z',
        },
        now,
      ),
    ).toBeNull()
  })
})
