import { describe, expect, it } from 'vitest'

import {
  normalizePersonName,
  similarPersonNames,
} from '../../src/personnel/name-match.js'

function matches(firstName: string, lastName: string) {
  return similarPersonNames(
    { firstName, lastName },
    { firstName: 'Jorge', lastName: 'Pérez' },
  )
}

describe('coincidencia tolerante de nombres de personal', () => {
  it('normaliza mayúsculas, acentos y espacios', () => {
    expect(normalizePersonName('  José   María ')).toBe('jose maria')
  })

  it('detecta nombres y apellidos iguales o con una diferencia', () => {
    expect(matches('JORGE', 'perez')).toBe(true)
    expect(matches('Jorje', 'Pérez')).toBe(true)
    expect(matches('Jorge', 'Peres')).toBe(true)
    expect(matches('Jorje', 'Peres')).toBe(true)
  })

  it('descarta diferencias de más de un carácter', () => {
    expect(matches('Jorge', 'Pérez')).toBe(true)
    expect(matches('Xxorge', 'Pérez')).toBe(false)
    expect(matches('Jorge', 'Gómez')).toBe(false)
  })

  it('exige igualdad exacta para nombres de una o dos letras', () => {
    const short = { firstName: 'Al', lastName: 'Paz' }
    expect(
      similarPersonNames(short, { firstName: 'Al', lastName: 'Paz' }),
    ).toBe(true)
    expect(
      similarPersonNames(short, { firstName: 'An', lastName: 'Paz' }),
    ).toBe(false)
    expect(
      similarPersonNames(
        { firstName: 'Ana', lastName: 'Paz' },
        { firstName: 'Ani', lastName: 'Paz' },
      ),
    ).toBe(true)
  })
})
