import type ExcelJS from 'exceljs'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, createScopedUser } from './api-helpers.js'
import { loadWorkbook, sheetValues } from './filters-exports-fixtures.js'
import {
  getGrowth,
  setupGrowthFixture,
  todayInMonterrey,
  type GrowthFixture,
} from './personnel-growth-fixtures.js'

let fixture: GrowthFixture
let ctx: GrowthFixture['ctx']
let adminCookie: string

beforeAll(async () => {
  fixture = await setupGrowthFixture()
  ctx = fixture.ctx
  adminCookie = fixture.adminCookie
})

afterAll(async () => {
  await ctx.close()
})

function growth(path: string, cookie = adminCookie) {
  return getGrowth(ctx, adminCookie, path, cookie)
}

it('calcula crecimiento en el rango con límites de día y agrupaciones', async () => {
  const { status, data } = await growth(
    '/api/dashboard/personnel/growth?from=2025-02-01&to=2025-02-28',
  )
  expect(status).toBe(200)
  expect(data.startDate).toBe('2025-02-01')
  expect(data.endDate).toBe('2025-02-28')
  expect(data.minCreatedDate).toBe('2025-01-10')
  expect(data.totals).toEqual({
    initial: 2,
    final: 3,
    increment: 1,
    percent: 50,
  })
  expect(data.byUnit.map((row) => row.name)).toEqual([
    'Dirección General',
    'Operaciones Norte',
  ])
  expect(
    data.byUnit.find((row) => row.name === 'Dirección General'),
  ).toMatchObject({
    initial: 1,
    final: 2,
    increment: 1,
    percent: 100,
    buildings: ['Edificio Central'],
  })
  expect(
    data.byUnit.find((row) => row.name === 'Operaciones Norte'),
  ).toMatchObject({
    initial: 1,
    final: 1,
    increment: 0,
    percent: 0,
    buildings: ['Edificio Norte'],
  })
  expect(
    data.byBuilding.find((row) => row.name === 'Edificio Central'),
  ).toMatchObject({ initial: 1, final: 2, increment: 1, percent: 100 })
  expect(
    data.byFloor.find((row) => row.floorName === 'Piso Norte'),
  ).toMatchObject({
    buildingName: 'Edificio Norte',
    initial: 1,
    final: 1,
    increment: 0,
    percent: 0,
  })
  expect(data.byUnit.some((row) => row.name === 'Dora')).toBe(false)

  const invalid = await growth(
    '/api/dashboard/personnel/growth?from=2025-03-01&to=2025-02-01',
  )
  expect(invalid.status).toBe(400)
})

it('usa fecha mínima y hoy por defecto con porcentaje nulo sin inicial', async () => {
  const { status, data } = await growth('/api/dashboard/personnel/growth')
  expect(status).toBe(200)
  expect(data.startDate).toBe('2025-01-10')
  expect(data.endDate).toBe(todayInMonterrey())
  expect(data.minCreatedDate).toBe('2025-01-10')
  expect(data.totals).toEqual({
    initial: 0,
    final: 4,
    increment: 4,
    percent: null,
  })
})

it('filtra solo personas con asignación activa del tipo de medio', async () => {
  const baseType = await growth(
    `/api/dashboard/personnel/growth?from=2025-01-01&to=2025-12-31&mediaTypeId=${fixture.base.mediaTypeId}`,
  )
  expect(baseType.status).toBe(200)
  expect(baseType.data.totals).toEqual({
    initial: 0,
    final: 1,
    increment: 1,
    percent: null,
  })
  expect(baseType.data.byUnit.map((row) => row.name)).toEqual([
    'Dirección General',
  ])

  const northType = await growth(
    `/api/dashboard/personnel/growth?from=2025-01-01&to=2025-12-31&mediaTypeId=${fixture.north.mediaTypeId}`,
  )
  expect(northType.data.totals.final).toBe(1)
  expect(northType.data.byUnit.map((row) => row.name)).toEqual([
    'Operaciones Norte',
  ])
})

it('aplica alcance y exige personnel.view en crecimiento y exportación', async () => {
  const viewer = await createScopedUser(ctx, adminCookie, {
    email: 'growth-scope@example.com',
    password: 'contraseña-growth-1',
    roleName: 'Crecimiento alcance',
    capabilities: ['personnel.view'],
    scopeEntries: [{ kind: 'location', id: fixture.base.buildingId }],
  })
  const scoped = await growth(
    '/api/dashboard/personnel/growth?from=2025-02-01&to=2025-02-28',
    viewer.cookie,
  )
  expect(scoped.status).toBe(200)
  expect(scoped.data.totals).toMatchObject({
    initial: 1,
    final: 2,
    increment: 1,
    percent: 100,
  })
  expect(scoped.data.byUnit.map((row) => row.name)).toEqual([
    'Dirección General',
  ])

  const denied = await createScopedUser(ctx, adminCookie, {
    email: 'growth-denied@example.com',
    password: 'contraseña-growth-2',
    roleName: 'Sin personal crecimiento',
    capabilities: ['media.view'],
  })
  for (const url of [
    '/api/dashboard/personnel/growth',
    `/api/dashboard/personnel/growth/export?from=2025-02-01&to=2025-02-28`,
  ]) {
    const response = await ctx.app.inject({
      method: 'GET',
      url,
      headers: cookieHeaders(denied.cookie),
    })
    expect(response.statusCode).toBe(403)
  }
})

it('exporta el crecimiento con resumen y desgloses', async () => {
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/dashboard/personnel/growth/export?from=2025-02-01&to=2025-02-28',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, 'growth export')
  expect(response.headers['content-type']).toContain('spreadsheetml')
  expect(response.headers['content-disposition']).toContain(
    'Crecimiento_Personal_Nexa_',
  )
  const workbook = await loadWorkbook(response.rawPayload)
  expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Resumen',
    'Unidades',
    'Edificios',
    'Pisos',
  ])
  const summary = workbook.getWorksheet('Resumen') as ExcelJS.Worksheet
  const summaryRows = sheetValues(summary)
  expect(summaryRows.find((row) => row[0] === 'Inicial')?.[1]).toBe('2')
  expect(summaryRows.find((row) => row[0] === 'Final')?.[1]).toBe('3')
  expect(summaryRows.find((row) => row[0] === 'Porcentaje')?.[2]).toBe('0.5')
  const units = sheetValues(workbook.getWorksheet('Unidades')!)
    .map((row) => row.join(' '))
    .join(' | ')
  expect(units).toContain('Dirección General')
  expect(units).toContain('Operaciones Norte')
  const buildings = sheetValues(workbook.getWorksheet('Edificios')!)
    .map((row) => row.join(' '))
    .join(' | ')
  expect(buildings).toContain('Edificio Central')
  const floors = sheetValues(workbook.getWorksheet('Pisos')!)
    .map((row) => row.join(' '))
    .join(' | ')
  expect(floors).toContain('Piso Norte')
})

it('exporta el crecimiento filtrado por tipo de medio', async () => {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/dashboard/personnel/growth/export?from=2025-01-01&to=2025-12-31&mediaTypeId=${fixture.base.mediaTypeId}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, 'filtered growth export')
  const workbook = await loadWorkbook(response.rawPayload)
  const summary = sheetValues(workbook.getWorksheet('Resumen')!)
  expect(summary.find((row) => row[0] === 'Inicial')?.[1]).toBe('0')
  expect(summary.find((row) => row[0] === 'Final')?.[1]).toBe('1')
  expect(summary.find((row) => row[0] === 'Porcentaje')?.[2]).toBe('—')
  const units = sheetValues(workbook.getWorksheet('Unidades')!)
    .map((row) => row.join(' '))
    .join(' | ')
  expect(units).toContain('Dirección General')
  expect(units).not.toContain('Operaciones Norte')
})
