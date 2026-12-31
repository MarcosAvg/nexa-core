import { describe, expect, it } from 'vitest'

import { resolveTicketOutcome } from '../../src/tickets/outcomes.js'

describe('resolveTicketOutcome', () => {
  it('valida el tipo antes de aceptar no_change', () => {
    expect(resolveTicketOutcome('block', { outcome: 'no_change' })).toBe(
      'no_change',
    )
    expect(() =>
      resolveTicketOutcome('unknown', { outcome: 'no_change' }),
    ).toThrow(/resultado no corresponde/)
  })
})
