import { describe, expect, it } from 'vitest'

import { auditActionTone } from './action-tone'

describe('tonos de acciones de auditoría', () => {
  it('distingue acciones exitosas, informativas, en pausa y destructivas', () => {
    expect(auditActionTone('resolved')).toBe('success')
    expect(auditActionTone('created')).toBe('info')
    expect(auditActionTone('paused')).toBe('warning')
    expect(auditActionTone('rejected')).toBe('destructive')
    expect(auditActionTone('purged')).toBe('destructive')
    expect(auditActionTone('otra')).toBe('neutral')
  })
})
