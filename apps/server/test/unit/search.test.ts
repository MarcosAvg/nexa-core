import { describe, expect, it } from 'vitest'

import { normalizeSearchTokens } from '../../src/db/search.js'

describe('normalización de búsqueda', () => {
  it('pasa a minúsculas, quita acentos y separa tokens sin duplicados', () => {
    expect(normalizeSearchTokens('  Marcos   ADRIÁN  marcos ')).toEqual([
      'marcos',
      'adrian',
    ])
  })

  it('devuelve una lista vacía para términos en blanco', () => {
    expect(normalizeSearchTokens('   ')).toEqual([])
  })
})
