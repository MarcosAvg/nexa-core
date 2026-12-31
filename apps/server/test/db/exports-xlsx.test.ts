import type ExcelJS from 'exceljs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { assertStatus, createScopedUser, setupAdmin } from './api-helpers.js'
import {
  get,
  loadWorkbook,
  seedFixture,
  sheetValues,
  type FilterExportFixture,
} from './filters-exports-fixtures.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let adminCookie: string
let f: FilterExportFixture

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  f = await seedFixture(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
})

async function exportSheet(
  url: string,
  sheetName: string,
  cookie = adminCookie,
) {
  const response = await get(ctx, url, cookie)
  assertStatus(response, 200, `GET ${url}`)
  const book = await loadWorkbook(response.rawPayload)
  const sheet = book.getWorksheet(sheetName) as ExcelJS.Worksheet
  return { response, values: sheetValues(sheet), sheet }
}

describe('exportación de personal', () => {
  it('exporta filas filtradas con grupos y respeta alcance', async () => {
    const { response, values } = await exportSheet(
      `/api/personnel/export?buildingId=${f.base.buildingId}`,
      'Personal',
    )
    expect(response.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    expect(response.headers['content-disposition']).toContain('Personal_Nexa_')
    expect(values[1]?.join(' ')).toContain('Filtros: Edificio')
    expect(values[2]).toEqual(
      expect.arrayContaining([
        'IDENTIFICACIÓN',
        'ADSCRIPCIÓN',
        'UBICACIÓN',
        'JORNADA',
        'ESTADO',
        'MEDIOS',
      ]),
    )
    expect(values[3]).toContain('Nombre(s)')
    expect(values[3]).toContain('Medios asignados')
    const names = values.slice(4).map((row) => row[0])
    expect(names).toContain('Ana')
    expect(names).not.toContain('Beto')

    const scoped = await createScopedUser(ctx, adminCookie, {
      email: 'viewer.personnel@example.com',
      password: 'contraseña-export-2',
      roleName: 'Visor personal export',
      capabilities: ['personnel.view'],
      scopeEntries: [{ kind: 'location', id: f.base.buildingId }],
    })
    const scopedExport = await exportSheet(
      '/api/personnel/export',
      'Personal',
      scoped.cookie,
    )
    const scopedNames = scopedExport.values.slice(4).map((row) => row[0])
    expect(scopedNames).toContain('Ana')
    expect(scopedNames).not.toContain('Beto')
  })
})

describe('directorio de personal enriquecido', () => {
  it('incluye accesos especiales, jornada separada y columnas por medio', async () => {
    const { values } = await exportSheet(
      `/api/personnel/export?buildingId=${f.base.buildingId}`,
      'Personal',
    )
    expect(values[2]).toEqual(
      expect.arrayContaining([
        'ACCESO TARJETA RFID',
        'ACCESO CREDENCIAL NORTE',
      ]),
    )
    const headers = values[3] ?? []
    expect(headers).toEqual(
      expect.arrayContaining([
        'Accesos especiales autorizados',
        'Entrada',
        'Salida',
        'Folio(s)',
        'Pisos autorizados',
      ]),
    )
    const groupIndex = (values[2] ?? []).indexOf('ACCESO TARJETA RFID')
    expect(groupIndex).toBeGreaterThanOrEqual(0)
    const anaIndex = values.findIndex((row) => row[0] === 'Ana')
    expect(anaIndex).toBeGreaterThan(3)
    expect(values[anaIndex]?.[groupIndex]).toBe('EXP-BASE-1')
    expect(values[anaIndex]?.[groupIndex + 1]).toContain('Piso 1')
    expect(values[anaIndex]?.[groupIndex + 2]).toContain(
      'Edificio Central · Estacionamiento',
    )
  })

  it('omite la columna de accesos especiales si nadie del filtro tiene', async () => {
    const { values } = await exportSheet(
      `/api/personnel/export?buildingId=${f.second.buildingId}`,
      'Personal',
    )
    expect(values[3] ?? []).not.toContain('Accesos especiales autorizados')
  })
})

describe('exportación de medios', () => {
  it('exporta medios filtrados con grupos y encabezados', async () => {
    const { response, values, sheet } = await exportSheet(
      `/api/access-media/export?mediaTypeId=${f.base.mediaTypeId}`,
      'Medios',
    )
    expect(response.headers['content-disposition']).toContain('Medios_Nexa_')
    expect(values[2]).toEqual(
      expect.arrayContaining([
        'IDENTIFICACIÓN',
        'ASIGNACIÓN',
        'CONFIGURACIÓN DEL TIPO',
        'REGISTRO',
      ]),
    )
    expect(values[3]).toContain('Tipo de medio')
    expect(values[3]).toContain('Persona asignada')
    const folios = values.slice(4).map((row) => row[1])
    expect(folios).toEqual(expect.arrayContaining(['EXP-BASE-1', 'EXP-BASE-2']))
    expect(folios).not.toContain('EXP-NORTE-1')
    expect(sheet.views?.[0]).toMatchObject({ xSplit: 2, ySplit: 4 })
  })
})

describe('exportación de por entregar', () => {
  it('exporta medios pendientes con grupos y filtros', async () => {
    const { response, values } = await exportSheet(
      '/api/pending-deliveries/export',
      'Por entregar',
    )
    expect(response.headers['content-disposition']).toContain(
      'Por_Entregar_Nexa_',
    )
    expect(values[2]).toEqual(
      expect.arrayContaining([
        'PERSONA',
        'UBICACIÓN',
        'JORNADA',
        'MEDIO',
        'ENTREGA',
      ]),
    )
    expect(values[3]).toContain('Siguiente acción')
    expect(values.slice(4)).toHaveLength(1)
    expect(values[4]).toEqual(
      expect.arrayContaining(['Ana Exportable', 'EXP-BASE-1', 'Asignación']),
    )

    const filtered = await exportSheet(
      `/api/pending-deliveries/export?organizationalUnitId=${f.second.orgUnitId}`,
      'Por entregar',
    )
    expect(filtered.values.slice(4)).toHaveLength(0)
  })
})

describe('estilo de exportaciones', () => {
  it('aplica banda de título, grupos, tonos e impresión', async () => {
    const { sheet } = await exportSheet(
      `/api/personnel/export?buildingId=${f.base.buildingId}`,
      'Personal',
    )
    expect(sheet.getCell('A1').fill).toMatchObject({
      fgColor: { argb: 'FF1E293B' },
    })
    expect(sheet.getCell('A2').fill).toMatchObject({
      fgColor: { argb: 'FFF8FAFC' },
    })
    expect(sheet.getCell('A2').value).toContain('Nexa')
    expect(sheet.getCell('A3').fill).toMatchObject({
      fgColor: { argb: 'FFDBEAFE' },
    })
    expect(sheet.getCell('A4').font?.color).toMatchObject({
      argb: 'FFFFFFFF',
    })
    const rows = sheetValues(sheet)
    const headers = rows[3] ?? []
    const statusCol = headers.indexOf('Estado administrativo') + 1
    expect(statusCol).toBeGreaterThan(0)
    const anaRow = rows.findIndex((row) => row[0] === 'Ana') + 1
    expect(anaRow).toBeGreaterThan(4)
    expect(sheet.getCell(anaRow, statusCol).fill).toMatchObject({
      fgColor: { argb: 'FFD1FAE5' },
    })
    expect(sheet.getCell(anaRow, statusCol).alignment).toMatchObject({
      horizontal: 'center',
      vertical: 'middle',
    })
    expect(sheet.getCell(anaRow, 1).alignment).toMatchObject({
      horizontal: 'center',
      vertical: 'middle',
    })
    expect(String(sheet.getCell('A1').value)).toBe('Personal')
    expect(sheet.getImages()).toHaveLength(0)
    expect(sheet.views?.[0]).toMatchObject({
      state: 'frozen',
      ySplit: 4,
      xSplit: 2,
    })
    expect(String(sheet.autoFilter)).toMatch(/^A4:[A-Z]+4$/)
    expect(sheet.pageSetup.orientation).toBe('landscape')
    expect(sheet.properties.tabColor).toMatchObject({ argb: 'FF1E40AF' })
  })
})

describe('permisos de exportación', () => {
  it('rechaza sin capacidad y permite por entregar con tickets.view', async () => {
    const viewer = await createScopedUser(ctx, adminCookie, {
      email: 'viewer.tickets@example.com',
      password: 'contraseña-export-3',
      roleName: 'Visor tiquets export',
      capabilities: ['tickets.view'],
    })
    const denied = await get(ctx, '/api/personnel/export', viewer.cookie)
    assertStatus(denied, 403, 'personnel export denied')
    const mediaDenied = await get(
      ctx,
      '/api/access-media/export',
      viewer.cookie,
    )
    assertStatus(mediaDenied, 403, 'media export denied')
    const pending = await get(
      ctx,
      '/api/pending-deliveries/export',
      viewer.cookie,
    )
    assertStatus(pending, 200, 'pending export with tickets.view')
  })
})
