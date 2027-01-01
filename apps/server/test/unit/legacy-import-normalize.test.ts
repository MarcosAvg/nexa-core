import { describe, expect, it } from 'vitest'

import {
  normalizePersonName,
  normalizeSentence,
} from '../../src/legacy-import/transforms.js'

describe('normalización de mayúsculas migradas', () => {
  it('normaliza nombres con partículas e iniciales', () => {
    expect(normalizePersonName('ANA DE LA CRUZ')).toBe('Ana de la Cruz')
    expect(normalizePersonName('JUAN PÉREZ')).toBe('Juan Pérez')
    expect(normalizePersonName('J. GUADALUPE')).toBe('J. Guadalupe')
    expect(normalizePersonName('MA. TERESA')).toBe('MA. Teresa')
    expect(normalizePersonName('Ana de la Cruz')).toBe('Ana de la Cruz')
  })

  it('normaliza área y puesto a oración conservando siglas', () => {
    expect(normalizeSentence('DESPACHO DE LA SSA')).toBe('Despacho de la SSA')
    expect(normalizeSentence('DCBS / COORD. CONTRATACION DE BIENES')).toBe(
      'DCBS / COORD. contratacion de bienes',
    )
    expect(normalizeSentence('ANALISTA DE R.H.')).toBe('Analista de R.H.')
    expect(normalizeSentence('OIC SECRETARIA DE MOVILIDAD')).toBe(
      'OIC secretaria de movilidad',
    )
    expect(normalizeSentence('COORDINADOR DE RPBI Y EPIDEMIOLOGIA')).toBe(
      'Coordinador de RPBI y epidemiologia',
    )
    expect(normalizeSentence('SERVICIO SOCIAL - UANL')).toBe(
      'Servicio social - UANL',
    )
    expect(normalizeSentence('OIC Igualdad de inclusión')).toBe(
      'OIC Igualdad de inclusión',
    )
  })

  it('conserva acentos existentes y no inventa faltantes', () => {
    expect(normalizePersonName('VERÓNICA FERNANDA')).toBe('Verónica Fernanda')
    expect(normalizeSentence('DIRECCIÓN GENERAL COMPRO NL')).toBe(
      'Dirección general compro NL',
    )
  })
})
