import { describe, expect, it } from 'vitest'

import { extractPassToken } from '../../src/provisional-access/pass-token.js'
import { classifyProvisionalAccessStatus } from '../../src/provisional-access/status.js'

const TOKEN = 'a'.repeat(43)

describe('classifyProvisionalAccessStatus', () => {
  it('returns without_media when there are no active assignments', () => {
    expect(classifyProvisionalAccessStatus([])).toBe('without_media')
  })

  it('classifies assigned media as pending delivery or in process', () => {
    expect(
      classifyProvisionalAccessStatus([
        { status: 'assigned', requiresProgramming: false, programmed: false },
      ]),
    ).toBe('pending_delivery')
    expect(
      classifyProvisionalAccessStatus([
        { status: 'assigned', requiresProgramming: true, programmed: false },
      ]),
    ).toBe('in_process')
  })

  it('prioritizes pending delivery over in process, delivered and blocked', () => {
    expect(
      classifyProvisionalAccessStatus([
        { status: 'blocked', requiresProgramming: false, programmed: false },
        { status: 'delivered', requiresProgramming: false, programmed: false },
        { status: 'assigned', requiresProgramming: true, programmed: false },
      ]),
    ).toBe('in_process')
    expect(
      classifyProvisionalAccessStatus([
        { status: 'delivered', requiresProgramming: false, programmed: false },
        { status: 'assigned', requiresProgramming: false, programmed: false },
      ]),
    ).toBe('pending_delivery')
  })

  it('classifies delivered and blocked media and ignores unavailable rows', () => {
    expect(
      classifyProvisionalAccessStatus([
        { status: 'delivered', requiresProgramming: true, programmed: true },
        { status: 'available', requiresProgramming: false, programmed: false },
      ]),
    ).toBe('delivered')
    expect(
      classifyProvisionalAccessStatus([
        { status: 'blocked', requiresProgramming: false, programmed: false },
      ]),
    ).toBe('blocked')
    expect(
      classifyProvisionalAccessStatus([
        { status: 'retired', requiresProgramming: false, programmed: false },
      ]),
    ).toBe('without_media')
  })
})

describe('extractPassToken', () => {
  it('accepts a raw opaque token', () => {
    expect(extractPassToken(TOKEN)).toBe(TOKEN)
  })

  it('extracts the token from app URLs with token or qr parameters', () => {
    expect(
      extractPassToken(`https://nexa.local/acceso-provisional?token=${TOKEN}`),
    ).toBe(TOKEN)
    expect(
      extractPassToken(`https://nexa.local/#/acceso-provisional?qr=${TOKEN}`),
    ).toBe(TOKEN)
  })

  it('rejects values without a valid token', () => {
    expect(extractPassToken('')).toBeNull()
    expect(extractPassToken('short')).toBeNull()
    expect(
      extractPassToken('https://nexa.local/acceso-provisional?token=xyz'),
    ).toBeNull()
  })
})
