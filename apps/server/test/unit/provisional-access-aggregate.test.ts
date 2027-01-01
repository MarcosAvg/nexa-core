import { describe, expect, it } from 'vitest'

import { aggregateEntries } from '../../src/provisional-access/aggregate.js'
import { entry } from './provisional-access-test-data.js'

describe('aggregateEntries', () => {
  it('computes totals, recurrence and top reason', () => {
    const metrics = aggregateEntries(
      [
        entry({ id: '1' }),
        entry({ id: '2', recordedAt: '2026-12-01T16:00:00.000Z' }),
        entry({
          id: '3',
          personId: 'p2',
          personName: 'Luis Soto',
          reasonId: 'r2',
          reasonName: 'Extraviado',
          statusAtRegistration: 'pending_delivery',
          recordedAt: '2026-12-02T15:00:00.000Z',
        }),
      ],
      'America/Mexico_City',
    )
    expect(metrics.total).toBe(3)
    expect(metrics.uniquePeople).toBe(2)
    expect(metrics.recurrent).toBe(1)
    expect(metrics.frequent).toBe(0)
    expect(metrics.averagePerPerson).toBe(1.5)
    expect(metrics.topReason).toEqual({ name: 'Olvidado en casa', count: 2 })
  })

  it('breaks down snapshot statuses with percentages', () => {
    const metrics = aggregateEntries(
      [
        entry({ id: '1' }),
        entry({ id: '2' }),
        entry({ id: '3', statusAtRegistration: 'pending_delivery' }),
      ],
      'America/Mexico_City',
    )
    expect(
      metrics.byStatus.find((s) => s.status === 'pending_delivery'),
    ).toEqual({ status: 'pending_delivery', count: 1, percent: 33.3 })
  })
})
