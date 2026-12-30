import { describe, expect, it } from 'vitest'

import { isAccessOnlyModification } from './modification-access'

describe('clasificación de modificación', () => {
  it('detecta un tiquet legado de solo accesos', () => {
    expect(
      isAccessOnlyModification({
        access: { floorAccess: [], specialAccessIds: [] },
      }),
    ).toBe(true)
  })

  it('no considera solo accesos si hay datos base', () => {
    expect(
      isAccessOnlyModification({
        access: { floorAccess: [], specialAccessIds: [] },
        position: 'Jefa',
      }),
    ).toBe(false)
    expect(isAccessOnlyModification({ position: 'Jefa' })).toBe(false)
  })
})
