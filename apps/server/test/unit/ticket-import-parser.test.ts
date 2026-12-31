import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'

import { IMPORT_MAX_ROWS } from '../../src/tickets/import/contract.js'
import type { ImportCatalog } from '../../src/tickets/import/catalog.js'
import { parseImportWorkbook } from '../../src/tickets/import/parser.js'

const catalog: ImportCatalog = {
  units: [],
  buildings: [],
  schedules: [],
  mediaTypes: [
    {
      id: 'media-1',
      name: 'Tarjeta RFID',
      description: null,
      color: 'blue',
      sortOrder: null,
      isActive: true,
      buildingIds: [],
      hasFloors: true,
      requiresProgramming: false,
      requiresResponsiva: true,
      requiresIdentifier: true,
    },
  ],
}

async function fileBase64(workbook: ExcelJS.Workbook): Promise<string> {
  const data = await workbook.xlsx.writeBuffer()
  return Buffer.from(new Uint8Array(data)).toString('base64')
}

async function parseWorkbook(workbook: ExcelJS.Workbook) {
  return parseImportWorkbook({
    fileName: 'plantilla.xlsx',
    fileBase64: await fileBase64(workbook),
    catalog,
  })
}

describe('ticket import parser', () => {
  it('mapea filas por encabezados normalizados e ignora filas vacías', async () => {
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Altas')
    const headers = [
      'APELLIDOS',
      'NOMBRES',
      'área o equipo',
      'Pisos Tarjeta RFID',
      'Unidad organizacional',
    ]
    headers.forEach((header, index) => {
      sheet.getCell(4, index + 1).value = header
    })
    const data = ['Pérez', 'Ana', 'Seguridad', 'Piso 1, Piso 2', 'Dirección']
    data.forEach((value, index) => {
      sheet.getCell(5, index + 1).value = value
    })

    const rows = await parseWorkbook(workbook)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.sheet).toBe('creation')
    expect(rows[0]?.rowNumber).toBe(5)
    expect(rows[0]?.fields).toMatchObject({
      lastName: 'Pérez',
      firstName: 'Ana',
      areaTeam: 'Seguridad',
      'floorAccess:media-1': 'Piso 1, Piso 2',
      organizationalUnitId: 'Dirección',
    })
  })

  it('rechaza la plantilla anterior', async () => {
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('✅ ALTAS')
    sheet.getRow(5).values = [undefined, 'Pérez', 'Ana']
    await expect(parseWorkbook(workbook)).rejects.toMatchObject({
      code: 'invalid_import_file',
    })
  })

  it('rechaza archivos con más filas que el límite', async () => {
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Altas')
    sheet.getCell(4, 1).value = 'APELLIDOS'
    for (let index = 0; index <= IMPORT_MAX_ROWS; index += 1) {
      sheet.getCell(5 + index, 1).value = `Apellido ${index}`
    }
    await expect(parseWorkbook(workbook)).rejects.toMatchObject({
      code: 'import_too_large',
    })
  })
})
