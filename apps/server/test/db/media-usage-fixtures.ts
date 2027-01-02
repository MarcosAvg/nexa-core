import ExcelJS from 'exceljs'
import { sql } from 'drizzle-orm'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  assignMedia,
  createBaseStructure,
  createMedia,
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

export type PreviewRow = {
  personId: string
  firstName: string
  lastName: string
  employeeNumber: string | null
  email: string | null
  organizationalUnitId: string
  organizationalUnitName: string
  buildingId: string
  buildingName: string
  baseFloorId: string
  baseFloorName: string
  administrativeStatus: string
  mediaIdentifier: string | null
  mediaStatus: string
  count: number
  daysInactive: number | null
  usageLevel: string
}

export type PreviewDto = {
  mediaType: { id: string; name: string }
  threshold: number
  totalRows: number
  uniqueFolios: number
  matchedCount: number
  unmatchedCount: number
  totalUses: number
  averageUses: number
  lowUseCount: number
  noUseCount: number
  duplicates: Array<{
    folio: string
    occurrences: number
    totalCount: number
    rows: Array<{ count: number; daysInactive: number | null }>
  }>
  matched: PreviewRow[]
  unmatched: Array<{
    folio: string
    count: number
    daysInactive: number | null
  }>
  units: Array<{ unitId: string; unitName: string; matchedCount: number }>
}

export type NorthStructure = {
  buildingId: string
  floorId: string
  orgUnitId: string
}

export type UsageFixture = {
  ctx: TestContext
  adminCookie: string
  base: BaseStructure
  north: NorthStructure
  anaId: string
  usageFile: { fileName: string; fileBase64: string }
}

async function workbookBase64(
  rows: Array<Array<ExcelJS.CellValue>>,
): Promise<string> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Uso')
  const headers = ['Folio', 'Conteo', 'Última modificación', 'Último registro']
  headers.forEach((header, index) => {
    sheet.getCell(1, index + 1).value = header
  })
  rows.forEach((row, rowIndex) => {
    row.forEach((value, columnIndex) => {
      sheet.getCell(rowIndex + 2, columnIndex + 1).value = value
    })
  })
  const data = await workbook.xlsx.writeBuffer()
  return Buffer.from(new Uint8Array(data)).toString('base64')
}

async function post(
  ctx: TestContext,
  cookie: string,
  url: string,
  payload: Record<string, unknown>,
) {
  const response = await ctx.app.inject({
    method: 'POST',
    url,
    headers: cookieHeaders(cookie),
    payload,
  })
  assertStatus(response, 201, `POST ${url}`)
  return response
}

async function createNorth(
  ctx: TestContext,
  cookie: string,
  base: BaseStructure,
): Promise<NorthStructure> {
  const buildingId = (
    await post(ctx, cookie, '/api/buildings', { name: 'Edificio Norte' })
  ).json<{ id: string }>().id
  const floorId = (
    await post(ctx, cookie, '/api/floors', {
      buildingId,
      name: 'Piso Norte',
    })
  ).json<{ id: string }>().id
  const orgUnitId = (
    await post(ctx, cookie, '/api/organizational-units', {
      name: 'Operaciones Norte',
    })
  ).json<{ id: string }>().id
  const patch = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/media-types/${base.mediaTypeId}`,
    headers: cookieHeaders(cookie),
    payload: { buildingIds: [base.buildingId, buildingId] },
  })
  assertStatus(patch, 200, 'extend media type buildings')
  return { buildingId, floorId, orgUnitId }
}

async function createPeople(
  ctx: TestContext,
  cookie: string,
  base: BaseStructure,
  north: NorthStructure,
): Promise<{ anaId: string; betoId: string }> {
  const anaId = await createPerson(ctx, cookie, base, {
    firstName: 'Ana',
    lastName: 'Pérez',
    employeeNumber: 'EMP-ANA',
    email: 'ana.uso@example.com',
  })
  const betoId = await createPerson(ctx, cookie, base, {
    firstName: 'Beto',
    lastName: 'Norteño',
    employeeNumber: 'EMP-BETO',
    email: 'beto.uso@example.com',
    buildingId: north.buildingId,
    baseFloorId: north.floorId,
    organizationalUnitId: north.orgUnitId,
  })
  return { anaId, betoId }
}

async function createAssignedMedia(
  ctx: TestContext,
  fixture: {
    cookie: string
    base: BaseStructure
    anaId: string
    betoId: string
  },
): Promise<void> {
  const { cookie, base, anaId, betoId } = fixture
  const otherTypeId = (
    await post(ctx, cookie, '/api/media-types', {
      name: 'Credencial',
      buildingIds: [base.buildingId],
    })
  ).json<{ id: string }>().id
  const createAssigned = async (
    identifier: string,
    personId: string,
    mediaTypeId = base.mediaTypeId,
  ) => {
    const mediaId = await createMedia(ctx, cookie, base, {
      identifier,
      mediaTypeId,
    })
    await assignMedia(ctx, cookie, mediaId, personId)
  }
  await createAssigned('USE-001', anaId)
  await createAssigned('USE-002', betoId)
  await createAssigned('USE-003', anaId)
  await createAssigned('USE-004', anaId)
  await createAssigned('OTHER-1', anaId, otherTypeId)
}

export async function putSettings(
  fixture: UsageFixture,
  payload: Record<string, unknown>,
  cookie = fixture.adminCookie,
) {
  return fixture.ctx.app.inject({
    method: 'PUT',
    url: '/api/instance-settings',
    headers: cookieHeaders(cookie),
    payload,
  })
}

export function injectUsage(
  fixture: UsageFixture,
  url: string,
  payload: Record<string, unknown>,
  cookie = fixture.adminCookie,
) {
  return fixture.ctx.app.inject({
    method: 'POST',
    url,
    headers: cookieHeaders(cookie),
    payload,
  })
}

export async function preview(
  fixture: UsageFixture,
  payload: Record<string, unknown>,
  cookie = fixture.adminCookie,
): Promise<PreviewDto> {
  const response = await injectUsage(
    fixture,
    '/api/media-usage/preview',
    payload,
    cookie,
  )
  assertStatus(response, 200, 'usage preview')
  return response.json<PreviewDto>()
}

export async function workbook(rows: Array<Array<ExcelJS.CellValue>>) {
  return workbookBase64(rows)
}

export async function snapshotCounts(fixture: UsageFixture) {
  const result = await fixture.ctx.db.execute(sql`
    select
      (select count(*)::int from public.personnel) as personnel,
      (select count(*)::int from public.access_media) as media,
      (select count(*)::int from public.media_assignments) as assignments,
      (select count(*)::int from public.audit_events) as audit
  `)
  return result.rows[0]
}

export async function setupUsageFixture(): Promise<UsageFixture> {
  const ctx = await prepareTestDatabase()
  const adminCookie = await setupAdmin(ctx)
  const base = await createBaseStructure(ctx, adminCookie)
  const north = await createNorth(ctx, adminCookie, base)
  const { anaId, betoId } = await createPeople(ctx, adminCookie, base, north)
  await createAssignedMedia(ctx, {
    cookie: adminCookie,
    base,
    anaId,
    betoId,
  })
  const fixture: UsageFixture = {
    ctx,
    adminCookie,
    base,
    north,
    anaId,
    usageFile: {
      fileName: 'uso.xlsx',
      fileBase64: '',
    },
  }
  assertStatus(
    await putSettings(fixture, {
      usageMediaTypeId: base.mediaTypeId,
      usageThreshold: 10,
    }),
    200,
    'configure usage settings',
  )
  fixture.usageFile.fileBase64 = await workbookBase64([
    ['use-001', 12, '2026-01-10T00:00:00Z', '2026-01-01T00:00:00Z'],
    ['OTHER-1', 5, '2026-01-10T00:00:00Z', ''],
    ['NO-EXISTE', 0, '2026-01-10T00:00:00Z', ''],
    ['USE-002', 3, '2026-01-05T00:00:00Z', '2026-01-05T00:00:00Z'],
    ['USE-002', 4, '2026-01-06T00:00:00Z', ''],
    ['USE-003', 100, '2026-02-01T00:00:00Z', '2026-01-15T00:00:00Z'],
    ['USE-004', 0, '2026-01-08T00:00:00Z', ''],
  ])
  return fixture
}
