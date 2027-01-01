import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { ZodError } from 'zod'

import { resolveExportOptions } from '../../src/exports/options.js'
import {
  safeFilePart,
  uniqueFilePart,
  uniqueSheetName,
  zipBuffers,
} from '../../src/exports/units.js'

describe('opciones de exportación', () => {
  it('resuelve exportación plana, agrupada y zip', () => {
    expect(resolveExportOptions({})).toEqual({ grouped: false, zip: false })
    expect(resolveExportOptions({ group: 'unit' })).toEqual({
      grouped: true,
      zip: false,
    })
    expect(resolveExportOptions({ group: 'unit', format: 'zip' })).toEqual({
      grouped: true,
      zip: true,
    })
  })

  it('acepta filtros adicionales y rechaza zip sin grupo', () => {
    expect(
      resolveExportOptions({ group: 'unit', page: '2', search: 'ana' }),
    ).toEqual({ grouped: true, zip: false })
    expect(() => resolveExportOptions({ format: 'zip' })).toThrow(ZodError)
  })
})

describe('nombres de hoja y archivo', () => {
  it('limpia caracteres inválidos, trunca y evita colisiones', () => {
    const used = new Set<string>()
    const first = uniqueSheetName('Unidad: Centro / Norte?', used)
    expect(first).not.toMatch(/[:\\/?*[\]]/)
    expect(first.length).toBeLessThanOrEqual(31)
    const second = uniqueSheetName('Unidad: Centro / Norte?', used)
    expect(second).not.toBe(first)
    expect(second.length).toBeLessThanOrEqual(31)
    expect(second.endsWith(' (2)')).toBe(true)

    const names = new Set<string>()
    expect(uniqueSheetName('Nombre', names)).toBe('Nombre')
    expect(uniqueSheetName('Nombre', names)).toBe('Nombre (2)')
    expect(uniqueSheetName('', new Set())).toBe('Hoja')
  })

  it('genera partes de archivo seguras sin acentos', () => {
    expect(safeFilePart('Dirección de Operaciones / Norte')).toBe(
      'Direccion_de_Operaciones_Norte',
    )
    expect(safeFilePart('')).not.toBe('')
    expect(safeFilePart('   ')).not.toBe('')
  })

  it('evita partes de archivo repetidas', () => {
    const used = new Set<string>()
    expect(uniqueFilePart('Dirección General', used)).toBe('Direccion_General')
    expect(uniqueFilePart('Dirección General', used)).toBe(
      'Direccion_General_2',
    )
  })
})

describe('zipBuffers', () => {
  it('empaqueta archivos con su contenido', async () => {
    const buffer = await zipBuffers([
      { name: 'uno.txt', buffer: Buffer.from('contenido uno') },
      { name: 'dos.txt', buffer: Buffer.from('contenido dos') },
    ])
    const archive = await JSZip.loadAsync(buffer)
    expect(Object.keys(archive.files).sort()).toEqual(['dos.txt', 'uno.txt'])
    expect(await archive.file('uno.txt')?.async('string')).toBe('contenido uno')
    expect(await archive.file('dos.txt')?.async('string')).toBe('contenido dos')
  })
})
