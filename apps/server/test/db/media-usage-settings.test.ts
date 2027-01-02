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

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
})

type SettingsBody = {
  usageMediaTypeId: string | null
  usageThreshold: number
}

async function getSettings(cookie = adminCookie) {
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/instance-settings',
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, 'get instance settings')
  return response.json<SettingsBody>()
}

async function putSettings(
  payload: Record<string, unknown>,
  cookie = adminCookie,
) {
  return ctx.app.inject({
    method: 'PUT',
    url: '/api/instance-settings',
    headers: cookieHeaders(cookie),
    payload,
  })
}

async function getOptions(cookie?: string) {
  return ctx.app.inject({
    method: 'GET',
    url: '/api/media-usage/options',
    headers: cookie ? cookieHeaders(cookie) : {},
  })
}

async function loadFirstSheet(buffer: Buffer) {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(Uint8Array.from(buffer).buffer)
  const sheet = workbook.worksheets[0]
  if (!sheet) throw new Error('Workbook has no sheets')
  return sheet
}

it('devuelve los valores por defecto de uso en los ajustes', async () => {
  const settings = await getSettings()
  expect(settings.usageMediaTypeId).toBeNull()
  expect(settings.usageThreshold).toBe(10)
})

it('actualiza y valida los ajustes de uso', async () => {
  const updated = await putSettings({
    usageMediaTypeId: base.mediaTypeId,
    usageThreshold: 25,
  })
  assertStatus(updated, 200, 'update usage settings')
  expect(updated.json<SettingsBody>()).toMatchObject({
    usageMediaTypeId: base.mediaTypeId,
    usageThreshold: 25,
  })
  expect(await getSettings()).toMatchObject({
    usageMediaTypeId: base.mediaTypeId,
    usageThreshold: 25,
  })

  assertStatus(
    await putSettings({ usageThreshold: -1 }),
    400,
    'negative threshold',
  )
  assertStatus(
    await putSettings({ usageThreshold: 10001 }),
    400,
    'threshold above max',
  )

  const missingType = await putSettings({
    usageMediaTypeId: '00000000-0000-4000-8000-000000000000',
  })
  expect(missingType.statusCode).toBeGreaterThanOrEqual(400)
  expect(missingType.statusCode).toBeLessThan(500)

  const viewer = await createScopedUser(ctx, adminCookie, {
    email: 'viewer.usage.settings@example.com',
    password: 'contraseña-uso-1',
    roleName: 'Visor ajustes de uso',
    capabilities: ['media.view', 'personnel.view'],
  })
  assertStatus(
    await putSettings({ usageThreshold: 30 }, viewer.cookie),
    403,
    'viewer cannot update usage settings',
  )
})

it('expone opciones de uso solo con media.view y personnel.view', async () => {
  const both = await createScopedUser(ctx, adminCookie, {
    email: 'both.usage@example.com',
    password: 'contraseña-uso-2',
    roleName: 'Uso ambos permisos',
    capabilities: ['media.view', 'personnel.view'],
  })
  const options = await getOptions(both.cookie)
  assertStatus(options, 200, 'usage options')
  expect(options.json<Record<string, unknown>>()).toEqual({
    mediaType: { id: base.mediaTypeId, name: 'Tarjeta RFID' },
    defaultThreshold: 25,
  })

  const mediaOnly = await createScopedUser(ctx, adminCookie, {
    email: 'media.only.usage@example.com',
    password: 'contraseña-uso-3',
    roleName: 'Uso solo medios',
    capabilities: ['media.view'],
  })
  assertStatus(
    await getOptions(mediaOnly.cookie),
    403,
    'media only cannot get usage options',
  )

  const personnelOnly = await createScopedUser(ctx, adminCookie, {
    email: 'personnel.only.usage@example.com',
    password: 'contraseña-uso-4',
    roleName: 'Uso solo personal',
    capabilities: ['personnel.view'],
  })
  assertStatus(
    await getOptions(personnelOnly.cookie),
    403,
    'personnel only cannot get usage options',
  )

  assertStatus(await getOptions(), 401, 'anonymous usage options')
})

it('devuelve mediaType null cuando el tipo configurado está inactivo', async () => {
  const deactivate = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/media-types/${base.mediaTypeId}`,
    headers: cookieHeaders(adminCookie),
    payload: { isActive: false },
  })
  assertStatus(deactivate, 200, 'deactivate media type')

  const both = await createScopedUser(ctx, adminCookie, {
    email: 'inactive.usage@example.com',
    password: 'contraseña-uso-5',
    roleName: 'Uso tipo inactivo',
    capabilities: ['media.view', 'personnel.view'],
  })
  const options = await getOptions(both.cookie)
  assertStatus(options, 200, 'usage options inactive type')
  expect(options.json<Record<string, unknown>>()).toEqual({
    mediaType: null,
    defaultThreshold: 25,
  })

  const reactivate = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/media-types/${base.mediaTypeId}`,
    headers: cookieHeaders(adminCookie),
    payload: { isActive: true },
  })
  assertStatus(reactivate, 200, 'reactivate media type')
})

it('descarga la plantilla XLSX de conteo de uso', async () => {
  const both = await createScopedUser(ctx, adminCookie, {
    email: 'template.usage@example.com',
    password: 'contraseña-uso-6',
    roleName: 'Uso plantilla',
    capabilities: ['media.view', 'personnel.view'],
  })
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/media-usage/template',
    headers: cookieHeaders(both.cookie),
  })
  assertStatus(response, 200, 'usage template')
  expect(response.headers['content-type']).toContain(
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )

  const sheet = await loadFirstSheet(response.rawPayload)
  expect(sheet.name).toBe('Uso Tarjeta RFID')
  expect(sheet.getRow(3).values).toEqual([
    undefined,
    'Folio*',
    'Conteo*',
    'Última modificación',
    'Último registro',
  ])

  const mediaOnly = await createScopedUser(ctx, adminCookie, {
    email: 'template.media.only@example.com',
    password: 'contraseña-uso-7',
    roleName: 'Plantilla solo medios',
    capabilities: ['media.view'],
  })
  const forbidden = await ctx.app.inject({
    method: 'GET',
    url: '/api/media-usage/template',
    headers: cookieHeaders(mediaOnly.cookie),
  })
  assertStatus(forbidden, 403, 'usage template requires both capabilities')
})

it('sanea el nombre de la hoja con caracteres prohibidos y longitud mayor a 31', async () => {
  const longName = 'Tarjeta / Control: Edificio Norte [Especial] Muy Larga'
  const created = await ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(adminCookie),
    payload: { name: longName, buildingIds: [base.buildingId] },
  })
  assertStatus(created, 201, 'create special media type')
  const typeId = created.json<{ id: string }>().id
  try {
    assertStatus(
      await putSettings({ usageMediaTypeId: typeId }),
      200,
      'configure special media type',
    )
    const response = await ctx.app.inject({
      method: 'GET',
      url: '/api/media-usage/template',
      headers: cookieHeaders(adminCookie),
    })
    assertStatus(response, 200, 'usage template special name')
    const sheet = await loadFirstSheet(response.rawPayload)
    expect(sheet.name).toMatch(/^Uso Tarjeta/)
    expect(sheet.name.length).toBeLessThanOrEqual(31)
    for (const forbidden of ['/', ':', '[', ']', '*', '?', '\\']) {
      expect(sheet.name).not.toContain(forbidden)
    }
  } finally {
    assertStatus(
      await putSettings({ usageMediaTypeId: base.mediaTypeId }),
      200,
      'restore usage media type',
    )
  }
})
