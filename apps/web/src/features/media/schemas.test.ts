import { describe, expect, it } from 'vitest'

import { mediaSearchSchema } from './schemas'

describe('esquema de búsqueda de medios', () => {
  it('conserva los espacios en el término de búsqueda', () => {
    expect(mediaSearchSchema.parse({ search: 'Ana Pérez' }).search).toBe(
      'Ana Pérez',
    )
  })
})
