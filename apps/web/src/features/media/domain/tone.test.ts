import { describe, expect, it } from 'vitest'

import { mediaStatusTone } from './tone'

describe('tonos de medios', () => {
  it('mapea cada estado del medio a un tono semántico', () => {
    expect(mediaStatusTone('available')).toBe('neutral')
    expect(mediaStatusTone('assigned')).toBe('info')
    expect(mediaStatusTone('delivered')).toBe('success')
    expect(mediaStatusTone('blocked')).toBe('warning')
    expect(mediaStatusTone('retired')).toBe('destructive')
  })
})
