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
    'Plantilla_Tiquets_Nexa.xlsx',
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
  expect(altasHeaders).toContain('Pisos Tarjeta RFID')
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
