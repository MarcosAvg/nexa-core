import { describe, expect, it } from 'vitest'

import { filterOptions } from './filter-options'

const options = [
  { value: 'admin', label: 'Administración' },
  { value: 'norte', label: 'Edificio Norte' },
  { value: 'tarjeta', label: 'Tarjeta RFID' },
  { value: 'direccion', label: 'Dirección General' },
]

describe('filterOptions', () => {
  it('devuelve todas las opciones con consulta vacía', () => {
    expect(filterOptions(options, '')).toEqual(options)
    expect(filterOptions(options, '   ')).toEqual(options)
  })

  it('ignora mayúsculas y acentos', () => {
    expect(filterOptions(options, 'ADMINISTRACION')).toEqual([options[0]])
    expect(filterOptions(options, 'direccion')).toEqual([options[3]])
  })

  it('exige que todos los términos aparezcan', () => {
    expect(filterOptions(options, 'tarjeta rfid')).toEqual([options[2]])
    expect(filterOptions(options, 'edificio tarjeta')).toEqual([])
  })

  it('devuelve vacío si no hay coincidencias', () => {
    expect(filterOptions(options, 'inexistente')).toEqual([])
  })
})
