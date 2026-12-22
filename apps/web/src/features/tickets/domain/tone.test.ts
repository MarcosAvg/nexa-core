import { describe, expect, it } from 'vitest'

import { ticketStatusTone } from './tone'

describe('tonos de tiquetes', () => {
  it('mapea cada estado del tiquete a un tono semántico', () => {
    expect(ticketStatusTone('open')).toBe('neutral')
    expect(ticketStatusTone('in_progress')).toBe('info')
    expect(ticketStatusTone('paused')).toBe('warning')
    expect(ticketStatusTone('resolved')).toBe('success')
    expect(ticketStatusTone('rejected')).toBe('destructive')
    expect(ticketStatusTone('cancelled')).toBe('destructive')
  })
})
