import ExcelJS from 'exceljs'
import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createScopedUser,
  setupAdmin,
} from './api-helpers.js'
import {
  createBaseStructure,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'
import {
  DATA_START_ROW,
  HEADER_ROW,
  IMPORT_MAX_FILE_BYTES,
} from '../../src/tickets/import/contract.js'
import {
  SHEET_ACCENTS,
  TEMPLATE_COLORS,
} from '../../src/tickets/import/template-style.js'

let ctx: TestContext
let adminCookie: string
let base: BaseStructure

function rowValues(sheet: ExcelJS.Worksheet, row: number): string[] {
  return (sheet.getRow(row).values as ExcelJS.CellValue[])
    .slice(1)
    .map((value) =>
      value === null || value === undefined ? '' : String(value),
    )
}

async function loadWorkbook(buffer: Buffer): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(Uint8Array.from(buffer).buffer)
  return workbook
}

function templateFor(cookie: string) {
  return ctx.app.inject({
    method: 'GET',
    url: '/api/tickets/import/template',
    headers: cookieHeaders(cookie),
  })
}

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
})

it('genera la plantilla con hojas y columnas del contrato', async () => {
  const response = await templateFor(adminCookie)
  assertStatus(response, 200, 'template')
  expect(response.headers['content-type']).toContain(
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  expect(response.headers['content-disposition']).toContain(
    'Plantilla_Solicitudes_Nexa.xlsx',
  )

  const workbook = await loadWorkbook(response.rawPayload)
  expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Instrucciones',
    'Catálogos',
    'Altas',
    'Modificaciones',
    'Bajas',
    'Bloqueos',
    'Asignaciones',
    'Reportes de falla',
    'Reposiciones',
  ])

  const altas = workbook.getWorksheet('Altas')
  const modificaciones = workbook.getWorksheet('Modificaciones')
  expect(altas).toBeDefined()
  expect(modificaciones).toBeDefined()
  if (!altas || !modificaciones) return

  const altasHeaders = rowValues(altas, 4)
  expect(altasHeaders).toContain('Unidad organizacional *')
  expect(altasHeaders).toContain('Teléfono')
  expect(altasHeaders.indexOf('Teléfono')).toBe(
    altasHeaders.indexOf('Correo') + 1,
  )
  expect(altasHeaders).toContain('Pisos Tarjeta RFID · Edificio Central')
  expect(altasHeaders).not.toContain('Tipo de Personal *')
  expect(rowValues(modificaciones, 4)).toContain('Acción Tarjeta RFID')
})

it('oculta catálogos ajenos al alcance del solicitante', async () => {
  const building = await ctx.app.inject({
    method: 'POST',
    url: '/api/buildings',
    headers: cookieHeaders(adminCookie),
    payload: { name: 'Edificio Ajeno' },
  })
  assertStatus(building, 201, 'create foreign building')

  const requester = await createScopedUser(ctx, adminCookie, {
    email: 'import-template@example.com',
    password: 'contraseña-import-1',
    roleName: 'Solicitante plantilla',
    capabilities: ['tickets.create'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })

  const response = await templateFor(requester.cookie)
  assertStatus(response, 200, 'scoped template')
  const workbook = await loadWorkbook(response.rawPayload)
  const catalogs = workbook.getWorksheet('Catálogos')
  expect(catalogs).toBeDefined()
  if (!catalogs) return
  expect(catalogs.state).toBe('hidden')

  const values: string[] = []
  catalogs.eachRow((row) => {
    row.eachCell((cell) => {
      values.push(String(cell.value ?? ''))
    })
  })
  expect(values).toContain('Edificio Central')
  expect(values).not.toContain('Edificio Ajeno')
})

it('rechaza cuentas sin tickets.create', async () => {
  const viewer = await createScopedUser(ctx, adminCookie, {
    email: 'import-viewer@example.com',
    password: 'contraseña-import-2',
    roleName: 'Solo tiquets vista',
    capabilities: ['tickets.view'],
  })
  const response = await templateFor(viewer.cookie)
  assertStatus(response, 403, 'forbidden template')
})

function headerColumn(sheet: ExcelJS.Worksheet, label: string): number {
  const headers = rowValues(sheet, HEADER_ROW)
  return headers.indexOf(label) + 1
}

it('genera instrucciones y portada con el nuevo título', async () => {
  const response = await templateFor(adminCookie)
  const workbook = await loadWorkbook(response.rawPayload)
  const instructions = workbook.getWorksheet('Instrucciones')
  expect(instructions?.getCell('A1').value).toBe('Plantilla de solicitudes')
  const text = rowValues(instructions as ExcelJS.Worksheet, 1).join(' ')
  expect(String(instructions?.getCell('A2').value)).toContain(
    'Importación de tiquets',
  )
  expect(response.rawPayload.byteLength).toBeLessThan(IMPORT_MAX_FILE_BYTES)
  expect(text).toContain('Plantilla de solicitudes')
})

it('aplica títulos, grupos, colores y orden a las hojas', async () => {
  const response = await templateFor(adminCookie)
  const workbook = await loadWorkbook(response.rawPayload)
  const altas = workbook.getWorksheet('Altas') as ExcelJS.Worksheet
  expect(altas.getCell('A1').value).toBe('Alta de persona')
  expect(String(altas.getCell('A2').value)).toContain('Registra una persona')
  expect(rowValues(altas, 3)).toContain('IDENTIFICACIÓN')
  expect(rowValues(altas, 3)).toContain('UBICACIÓN')
  expect(rowValues(altas, 3)).toContain('JORNADA')
  expect(altas.views?.[0]).toMatchObject({
    state: 'frozen',
    ySplit: 4,
    xSplit: 2,
  })
  expect(altas.autoFilter).toBe(
    `A4:${altas.getColumn(altas.columnCount).letter}4`,
  )
  expect(altas.properties.tabColor).toMatchObject({
    argb: SHEET_ACCENTS.creation,
  })

  const headers = rowValues(altas, HEADER_ROW)
  expect(headers.indexOf('Pisos Tarjeta RFID · Edificio Central')).toBeLessThan(
    headers.indexOf('Horario *'),
  )
  const required = altas.getCell(HEADER_ROW, headerColumn(altas, 'Apellidos *'))
  expect(required.fill).toMatchObject({
    type: 'pattern',
    fgColor: { argb: TEMPLATE_COLORS.requiredFill },
  })
  expect(required.font?.color).toMatchObject({
    argb: TEMPLATE_COLORS.destructive,
  })

  const failure = workbook.getWorksheet(
    'Reportes de falla',
  ) as ExcelJS.Worksheet
  expect(failure.views?.[0]).toMatchObject({
    state: 'frozen',
    ySplit: 4,
    xSplit: 0,
  })
})

it('agrega desplegables planos desde la hoja de catálogos', async () => {
  const response = await templateFor(adminCookie)
  const workbook = await loadWorkbook(response.rawPayload)
  const altas = workbook.getWorksheet('Altas') as ExcelJS.Worksheet
  const unitCol = headerColumn(altas, 'Unidad organizacional *')
  const validation = altas.getCell(DATA_START_ROW, unitCol).dataValidation
  expect(validation.type).toBe('list')
  expect(validation.formulae?.[0]).toContain('Catálogos!')
  expect(validation.errorTitle).toBe('Valor inválido')

  const mods = workbook.getWorksheet('Modificaciones') as ExcelJS.Worksheet
  const actionCol = headerColumn(mods, 'Acción Tarjeta RFID')
  expect(mods.getCell(DATA_START_ROW, actionCol).dataValidation.type).toBe(
    'list',
  )
  const catalogs = workbook.getWorksheet('Catálogos') as ExcelJS.Worksheet
  const values: string[] = []
  catalogs.eachRow((row) =>
    row.eachCell((cell) => values.push(String(cell.value ?? ''))),
  )
  expect(values).not.toContain('Urgencias')
  expect(values).toContain('Reemplazar')
  expect(values).toContain('Piso 1')
})

it('omite columnas sin campo de importación o sin catálogo visible', async () => {
  const adminResponse = await templateFor(adminCookie)
  const adminBook = await loadWorkbook(adminResponse.rawPayload)
  const failure = adminBook.getWorksheet(
    'Reportes de falla',
  ) as ExcelJS.Worksheet
  const failureHeaders = rowValues(failure, HEADER_ROW)
  expect(failureHeaders).toContain('Descripción del problema *')
  expect(failureHeaders).not.toContain('Ubicación')
  expect(failureHeaders).not.toContain('Desde cuándo')
  expect(failureHeaders).not.toContain('Urgencia')

  const building = await ctx.app.inject({
    method: 'POST',
    url: '/api/buildings',
    headers: cookieHeaders(adminCookie),
    payload: { name: 'Edificio Sin Especiales' },
  })
  assertStatus(building, 201, 'create building without specials')
  const buildingId = building.json<{ id: string }>().id
  const requester = await createScopedUser(ctx, adminCookie, {
    email: 'import-empty-catalog@example.com',
    password: 'contraseña-import-3',
    roleName: 'Solicitante sin catálogos',
    capabilities: ['tickets.create'],
    scopeEntries: [{ kind: 'location', id: buildingId }],
  })
  const response = await templateFor(requester.cookie)
  assertStatus(response, 200, 'template without specials')
  const workbook = await loadWorkbook(response.rawPayload)
  const altas = workbook.getWorksheet('Altas') as ExcelJS.Worksheet
  const mods = workbook.getWorksheet('Modificaciones') as ExcelJS.Worksheet
  expect(rowValues(altas, HEADER_ROW)).not.toContain('Accesos especiales')
  expect(rowValues(altas, HEADER_ROW)).not.toContain(
    'Pisos Tarjeta RFID · Edificio Central',
  )
  expect(rowValues(mods, HEADER_ROW)).not.toContain(
    'Acción accesos especiales Tarjeta RFID',
  )
})

it('permite varios pisos por fila y ordena accesos antes de datos personales', async () => {
  const response = await templateFor(adminCookie)
  const workbook = await loadWorkbook(response.rawPayload)
  const altas = workbook.getWorksheet('Altas') as ExcelJS.Worksheet
  const mods = workbook.getWorksheet('Modificaciones') as ExcelJS.Worksheet
  const floorCol = headerColumn(altas, 'Pisos Tarjeta RFID · Edificio Central')
  expect(
    altas.getCell(DATA_START_ROW, floorCol).dataValidation?.type,
  ).toBeUndefined()
  expect(altas.getCell(HEADER_ROW, floorCol).note).toContain('coma')
  const modHeaders = rowValues(mods, HEADER_ROW)
  expect(modHeaders.indexOf('Acción Tarjeta RFID')).toBeLessThan(
    modHeaders.indexOf('Nuevo nombre'),
  )
  expect(rowValues(mods, 3).indexOf('ACCESOS TARJETA RFID')).toBeLessThan(
    rowValues(mods, 3).indexOf('DATOS PERSONALES'),
  )
  const assign = workbook.getWorksheet('Asignaciones') as ExcelJS.Worksheet
  const typeCol = headerColumn(assign, 'Tipo de medio *')
  expect(
    assign.getCell(DATA_START_ROW, typeCol).dataValidation.formulae?.[0],
  ).toContain('Catálogos!')
  const catalogs = workbook.getWorksheet('Catálogos') as ExcelJS.Worksheet
  const values: string[] = []
  catalogs.eachRow((row) =>
    row.eachCell((cell) => values.push(String(cell.value ?? ''))),
  )
  expect(values).toContain('Tipos de medio asignables')
})
