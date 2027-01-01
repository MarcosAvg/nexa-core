import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, createScopedUser } from './api-helpers.js'
import { loadWorkbook, sheetValues } from './filters-exports-fixtures.js'
import {
  creationValues,
  getTemplateWorkbook,
  setTemplateRow,
  setupPreviewFixture,
  workbookBase64,
  type PreviewFixture,
} from './ticket-import-helpers.js'

let fixture: PreviewFixture

async function ticketCount(): Promise<number> {
  const result = await fixture.ctx.db.execute(
    sql`select count(*)::int as count from public.tickets`,
  )
  return (result.rows[0] as { count: number }).count
}

async function reportWorkbook(cookie: string) {
  const workbook = await getTemplateWorkbook(fixture.ctx, fixture.adminCookie)
  setTemplateRow(workbook, 'creation', creationValues(), 5)
  setTemplateRow(
    workbook,
    'creation',
    creationValues({ Apellidos: '', Nombres: 'Sin apellido' }),
    6,
  )
  const fileBase64 = await workbookBase64(workbook)
  return fixture.ctx.app.inject({
    method: 'POST',
    url: '/api/tickets/import/conflict-report',
    headers: cookieHeaders(cookie),
    payload: {
      fileName: 'plantilla.xlsx',
      fileBase64,
      decisions: {},
      selected: ['creation:5'],
    },
  })
}

beforeAll(async () => {
  fixture = await setupPreviewFixture()
})

afterAll(async () => {
  await fixture.ctx.close()
})

it('genera el reporte de conflictos sin crear tiquets', async () => {
  const before = await ticketCount()
  const response = await reportWorkbook(fixture.adminCookie)
  assertStatus(response, 200, 'conflict report')
  expect(response.headers['content-type']).toContain(
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  expect(response.headers['content-disposition']).toContain(
    'Reporte_Conflictos_Importacion_',
  )
  const workbook = await loadWorkbook(response.rawPayload)
  const summarySheet = workbook.getWorksheet('Resumen')
  const detailSheet = workbook.getWorksheet('Detalle')
  expect(summarySheet).toBeDefined()
  expect(detailSheet).toBeDefined()
  const summary = sheetValues(summarySheet!)
  expect(summary).toContainEqual(['Total de filas', '2'])
  const detail = sheetValues(detailSheet!)
  const header = detail[3]
  expect(header).toEqual(
    expect.arrayContaining([
      'Hoja',
      'Fila',
      'Estado',
      'Seleccionada',
      'Resumen',
      'Conflictos',
      'Candidatos',
      'Datos capturados',
      'Cambios',
      'Accesos',
      'Tiquets duplicados',
    ]),
  )
  const rows = detail.slice(4)
  const ready = rows.find((item) => item[1] === '5')
  const failed = rows.find((item) => item[1] === '6')
  expect(ready?.[2]).toBe('Lista')
  expect(ready?.[3]).toBe('Sí')
  expect(failed?.[2]).toBe('Con error')
  expect(failed?.[3]).toBe('No')
  expect(failed?.join(' ')).toContain('Apellidos')
  expect(await ticketCount()).toBe(before)
})

it('rechaza el reporte sin tickets.create', async () => {
  const viewer = await createScopedUser(fixture.ctx, fixture.adminCookie, {
    email: 'report-viewer@example.com',
    password: 'contraseña-report-1',
    roleName: 'Visor reporte importación',
    capabilities: ['tickets.view'],
    scopeEntries: [
      { kind: 'location', id: fixture.base.buildingId },
      { kind: 'organizational', id: fixture.base.orgUnitId },
    ],
  })
  const response = await reportWorkbook(viewer.cookie)
  expect(response.statusCode).toBe(403)
})

it('rechaza archivos que no sean .xlsx', async () => {
  const response = await fixture.ctx.app.inject({
    method: 'POST',
    url: '/api/tickets/import/conflict-report',
    headers: cookieHeaders(fixture.adminCookie),
    payload: {
      fileName: 'plantilla.xls',
      fileBase64: 'AAAA',
      decisions: {},
      selected: [],
    },
  })
  expect(response.statusCode).toBeGreaterThanOrEqual(400)
  expect(response.statusCode).toBeLessThan(500)
})
