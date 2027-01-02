import ExcelJS from 'exceljs'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, createScopedUser } from './api-helpers.js'
import {
  injectUsage,
  preview,
  putSettings,
  setupUsageFixture,
  workbook,
  type UsageFixture,
} from './media-usage-fixtures.js'

let f: UsageFixture

beforeAll(async () => {
  f = await setupUsageFixture()
})

afterAll(async () => {
  await f.ctx.close()
})

it('previsualiza coincidencias, no encontrados y duplicados', async () => {
  const result = await preview(f, {
    ...f.usageFile,
    inactivityLimitDate: '2026-01-20',
  })
  expect(result.mediaType).toEqual({
    id: f.base.mediaTypeId,
    name: 'Tarjeta RFID',
  })
  expect(result).toMatchObject({
    threshold: 10,
    totalRows: 7,
    uniqueFolios: 6,
    matchedCount: 4,
    unmatchedCount: 2,
    totalUses: 119,
    lowUseCount: 1,
    noUseCount: 1,
  })
  expect(result.averageUses).toBeCloseTo(119 / 4)
  expect(result.matched.map((row) => row.mediaIdentifier)).toEqual([
    'USE-003',
    'USE-001',
    'USE-002',
    'USE-004',
  ])
  expect(result.unmatched).toEqual([
    { folio: 'NO-EXISTE', count: 0, daysInactive: null },
    { folio: 'OTHER-1', count: 5, daysInactive: null },
  ])
  expect(result.duplicates).toEqual([
    {
      folio: 'USE-002',
      occurrences: 2,
      totalCount: 7,
      rows: [
        { count: 3, daysInactive: 15 },
        { count: 4, daysInactive: null },
      ],
    },
  ])
})

it('detalla persona, ubicación, niveles y unidades agrupadas', async () => {
  const result = await preview(f, {
    ...f.usageFile,
    inactivityLimitDate: '2026-01-20',
  })
  expect(result.matched[1]).toMatchObject({
    personId: f.anaId,
    firstName: 'Ana',
    lastName: 'Pérez',
    employeeNumber: 'EMP-ANA',
    email: 'ana.uso@example.com',
    organizationalUnitId: f.base.orgUnitId,
    organizationalUnitName: 'Dirección General',
    buildingId: f.base.buildingId,
    buildingName: 'Edificio Central',
    baseFloorId: f.base.floorId,
    baseFloorName: 'Piso 1',
    administrativeStatus: 'active',
    mediaIdentifier: 'USE-001',
    mediaStatus: 'assigned',
    count: 12,
    daysInactive: 19,
    usageLevel: 'moderado',
  })
  expect(result.matched[2]).toMatchObject({
    mediaIdentifier: 'USE-002',
    count: 7,
    daysInactive: 15,
    usageLevel: 'bajo',
  })
  expect(result.matched[3]).toMatchObject({
    mediaIdentifier: 'USE-004',
    count: 0,
    daysInactive: null,
    usageLevel: 'sin_uso',
  })
  expect(result.units).toEqual([
    {
      unitId: f.base.orgUnitId,
      unitName: 'Dirección General',
      matchedCount: 3,
    },
    {
      unitId: f.north.orgUnitId,
      unitName: 'Operaciones Norte',
      matchedCount: 1,
    },
  ])
})

it('aplica filtro de fechas y umbral override en la vista previa', async () => {
  const filtered = await preview(f, {
    ...f.usageFile,
    creationLimitDate: '2026-01-15',
    inactivityLimitDate: '2026-01-20',
  })
  expect(filtered).toMatchObject({
    totalRows: 6,
    uniqueFolios: 5,
    matchedCount: 3,
    totalUses: 19,
    noUseCount: 1,
  })
  expect(filtered.matched.map((row) => row.mediaIdentifier)).toEqual([
    'USE-001',
    'USE-002',
    'USE-004',
  ])
  const high = await preview(f, { ...f.usageFile, threshold: 20 })
  expect(high.threshold).toBe(20)
  expect(high.matched.map((row) => row.usageLevel)).toEqual([
    'alto',
    'bajo',
    'bajo',
    'sin_uso',
  ])
  expect(high.lowUseCount).toBe(2)
})

it('agrupa variantes de mayúsculas y cruza un solo medio', async () => {
  const fileBase64 = await workbook([
    ['use-001', 2],
    ['USE-001', 3],
  ])
  const result = await preview(f, { fileName: 'variantes.xlsx', fileBase64 })
  expect(result).toMatchObject({
    uniqueFolios: 1,
    matchedCount: 1,
    unmatched: [],
    duplicates: [{ folio: 'use-001', occurrences: 2, totalCount: 5 }],
  })
  expect(result.matched).toMatchObject([
    { mediaIdentifier: 'USE-001', count: 5 },
  ])
})

it('aplica alcance de edificio y deja fuera de alcance como no encontrados', async () => {
  const scoped = await createScopedUser(f.ctx, f.adminCookie, {
    email: 'scoped.usage@example.com',
    password: 'contraseña-uso-scope',
    roleName: 'Uso alcance edificio',
    capabilities: ['media.view', 'personnel.view'],
    scopeEntries: [{ kind: 'location', id: f.base.buildingId }],
  })
  const scopedPreview = await preview(f, f.usageFile, scoped.cookie)
  expect(scopedPreview.matched.map((row) => row.mediaIdentifier)).toEqual([
    'USE-003',
    'USE-001',
    'USE-004',
  ])
  expect(scopedPreview.matchedCount).toBe(3)
  expect(scopedPreview.unmatched.map((row) => row.folio)).toEqual([
    'NO-EXISTE',
    'OTHER-1',
    'USE-002',
  ])
})

it('rechaza capacidades incompletas y ajustes sin catalogs.manage', async () => {
  const scoped = await createScopedUser(f.ctx, f.adminCookie, {
    email: 'both.usage@example.com',
    password: 'contraseña-uso-both',
    roleName: 'Uso alcance permisos',
    capabilities: ['media.view', 'personnel.view'],
    scopeEntries: [{ kind: 'location', id: f.base.buildingId }],
  })
  const mediaOnly = await createScopedUser(f.ctx, f.adminCookie, {
    email: 'media.only.usage@example.com',
    password: 'contraseña-uso-media',
    roleName: 'Uso solo medios',
    capabilities: ['media.view'],
  })
  const personnelOnly = await createScopedUser(f.ctx, f.adminCookie, {
    email: 'personnel.only.usage@example.com',
    password: 'contraseña-uso-personal',
    roleName: 'Uso solo personal',
    capabilities: ['personnel.view'],
  })
  for (const cookie of [mediaOnly.cookie, personnelOnly.cookie]) {
    for (const url of [
      '/api/media-usage/preview',
      '/api/media-usage/export',
      '/api/media-usage/export/zip',
    ]) {
      assertStatus(
        await injectUsage(f, url, f.usageFile, cookie),
        403,
        `usage ${url} requires both capabilities`,
      )
    }
    for (const url of [
      '/api/media-usage/options',
      '/api/media-usage/template',
    ]) {
      const response = await f.ctx.app.inject({
        method: 'GET',
        url,
        headers: cookieHeaders(cookie),
      })
      assertStatus(response, 403, `usage ${url} requires both capabilities`)
    }
  }
  assertStatus(
    await putSettings(f, { usageThreshold: 5 }, scoped.cookie),
    403,
    'usage settings require catalogs.manage',
  )
})

it('exige un tipo de medio configurado y activo', async () => {
  assertStatus(
    await putSettings(f, { usageMediaTypeId: null }),
    200,
    'clear usage type',
  )
  const unconfigured = await injectUsage(
    f,
    '/api/media-usage/preview',
    f.usageFile,
  )
  expect(unconfigured.statusCode).toBe(422)
  expect(unconfigured.json<{ error: { code: string } }>().error.code).toBe(
    'usage_not_configured',
  )
  assertStatus(
    await putSettings(f, { usageMediaTypeId: f.base.mediaTypeId }),
    200,
    'restore usage type',
  )
  const deactivate = await f.ctx.app.inject({
    method: 'PATCH',
    url: `/api/media-types/${f.base.mediaTypeId}`,
    headers: cookieHeaders(f.adminCookie),
    payload: { isActive: false },
  })
  assertStatus(deactivate, 200, 'deactivate media type')
  const inactive = await injectUsage(f, '/api/media-usage/preview', f.usageFile)
  expect(inactive.statusCode).toBe(422)
  expect(inactive.json<{ error: { code: string } }>().error.code).toBe(
    'usage_not_configured',
  )
  const reactivate = await f.ctx.app.inject({
    method: 'PATCH',
    url: `/api/media-types/${f.base.mediaTypeId}`,
    headers: cookieHeaders(f.adminCookie),
    payload: { isActive: true },
  })
  assertStatus(reactivate, 200, 'reactivate media type')
})

it('reutiliza la misma validación de errores de archivo', async () => {
  const book = new ExcelJS.Workbook()
  const sheet = book.addWorksheet('Otro')
  sheet.getCell(1, 1).value = 'Nombre'
  sheet.getCell(1, 2).value = 'Valor'
  const noColumns = Buffer.from(
    new Uint8Array(await book.xlsx.writeBuffer()),
  ).toString('base64')
  const badColumns = await injectUsage(f, '/api/media-usage/preview', {
    fileName: 'sin.xlsx',
    fileBase64: noColumns,
  })
  expect(badColumns.statusCode).toBe(422)
  expect(badColumns.json<{ error: { code: string } }>().error.code).toBe(
    'invalid_usage_file',
  )
  const txt = await injectUsage(f, '/api/media-usage/preview', {
    fileName: 'uso.txt',
    fileBase64: f.usageFile.fileBase64,
  })
  expect(txt.statusCode).toBe(400)
  const empty = await injectUsage(f, '/api/media-usage/preview', {
    fileName: 'uso.xlsx',
    fileBase64: '',
  })
  expect(empty.statusCode).toBe(400)
  const rows = Array.from({ length: 5001 }, (_, index) => [`F-${index}`, index])
  const tooLarge = await injectUsage(f, '/api/media-usage/preview', {
    fileName: 'grande.xlsx',
    fileBase64: await workbook(rows),
  })
  expect(tooLarge.statusCode).toBe(422)
  expect(tooLarge.json<{ error: { code: string } }>().error.code).toBe(
    'usage_too_large',
  )
})
