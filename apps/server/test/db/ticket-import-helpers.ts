import ExcelJS from 'exceljs'

import {
  HEADER_ROW,
  IMPORT_SHEET_LABELS,
  normalizeHeader,
  type ImportSheet,
} from '../../src/tickets/import/contract.js'
import type {
  ImportDecisions,
  ImportPreviewDto,
  ImportRowDto,
} from '../../src/tickets/import/dto.js'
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

export type PreviewFixture = {
  ctx: TestContext
  adminCookie: string
  base: BaseStructure
  requesterId: string
  requesterCookie: string
  secondFloorId: string
  secondMediaTypeId: string
  secondBuildingId: string
  secondBuildingFloorId: string
}

export async function adminPost(
  ctx: TestContext,
  cookie: string,
  url: string,
  payload: Record<string, unknown>,
): Promise<{ id: string }> {
  const response = await ctx.app.inject({
    method: 'POST',
    url,
    headers: cookieHeaders(cookie),
    payload,
  })
  assertStatus(response, 201, url)
  return response.json<{ id: string }>()
}

export async function setupPreviewFixture(): Promise<PreviewFixture> {
  const ctx = await prepareTestDatabase()
  const adminCookie = await setupAdmin(ctx)
  const base = await createBaseStructure(ctx, adminCookie)
  const secondFloor = await adminPost(ctx, adminCookie, '/api/floors', {
    buildingId: base.buildingId,
    name: 'Piso 2',
  })
  const updatedBaseType = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/media-types/${base.mediaTypeId}`,
    headers: cookieHeaders(adminCookie),
    payload: {
      floorIds: [base.floorId, secondFloor.id],
      specialAccessIds: [base.specialAccessId],
    },
  })
  assertStatus(updatedBaseType, 200, 'update base media type scope')
  const secondType = await adminPost(ctx, adminCookie, '/api/media-types', {
    name: 'Tarjeta KONE',
    buildingIds: [base.buildingId],
  })
  const secondBuilding = await adminPost(ctx, adminCookie, '/api/buildings', {
    name: 'Edificio Norte',
  })
  const secondBuildingFloor = await adminPost(ctx, adminCookie, '/api/floors', {
    buildingId: secondBuilding.id,
    name: 'Piso A',
  })
  const requester = await createScopedUser(ctx, adminCookie, {
    email: 'preview-import@example.com',
    password: 'contraseña-preview-1',
    roleName: 'Solicitante importación',
    capabilities: ['tickets.create'],
    scopeEntries: [
      { kind: 'location', id: base.buildingId },
      { kind: 'organizational', id: base.orgUnitId },
    ],
  })
  return {
    ctx,
    adminCookie,
    base,
    requesterId: requester.id,
    requesterCookie: requester.cookie,
    secondFloorId: secondFloor.id,
    secondMediaTypeId: secondType.id,
    secondBuildingId: secondBuilding.id,
    secondBuildingFloorId: secondBuildingFloor.id,
  }
}

export function creationValues(
  overrides: Record<string, string> = {},
): Record<string, string> {
  return {
    Apellidos: 'Pérez',
    Nombres: 'Ana',
    'No. empleado': 'E-100',
    Correo: 'ana.import@example.com',
    'Unidad organizacional': 'Dirección General',
    Edificio: 'Edificio Central',
    'Piso base': 'Piso 1',
    'Área o equipo': 'Seguridad',
    'Puesto o función': 'Guardia',
    Horario: 'Lunes a viernes',
    'Hora de entrada': '08:00',
    'Hora de salida': '17:00',
    'Pisos Tarjeta RFID · Edificio Central': 'Piso 1',
    'Accesos especiales Tarjeta RFID · Edificio Central': 'Estacionamiento',
    ...overrides,
  }
}

export async function getTemplateWorkbook(
  ctx: TestContext,
  cookie: string,
): Promise<ExcelJS.Workbook> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets/import/template',
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, 'download template')
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(Uint8Array.from(response.rawPayload).buffer)
  return workbook
}

export function setTemplateRow(
  workbook: ExcelJS.Workbook,
  sheetKey: ImportSheet,
  values: Record<string, string>,
  rowNumber = 5,
): void {
  const sheet = workbook.getWorksheet(IMPORT_SHEET_LABELS[sheetKey])
  if (!sheet) throw new Error(`Missing sheet ${sheetKey}`)
  const headers = new Map<string, number>()
  sheet.getRow(HEADER_ROW).eachCell((cell, col) => {
    if (cell.value !== null && cell.value !== undefined) {
      headers.set(normalizeHeader(String(cell.value)), col)
    }
  })
  for (const [label, value] of Object.entries(values)) {
    const col = headers.get(normalizeHeader(label))
    if (!col) throw new Error(`Missing header ${label} on ${sheetKey}`)
    sheet.getCell(rowNumber, col).value = value
  }
}

export async function workbookBase64(
  workbook: ExcelJS.Workbook,
): Promise<string> {
  const data = await workbook.xlsx.writeBuffer()
  return Buffer.from(new Uint8Array(data)).toString('base64')
}

export async function postPreview(
  ctx: TestContext,
  cookie: string,
  workbook: ExcelJS.Workbook,
  decisions: ImportDecisions = {},
) {
  const fileBase64 = await workbookBase64(workbook)
  return ctx.app.inject({
    method: 'POST',
    url: '/api/tickets/import/preview',
    headers: cookieHeaders(cookie),
    payload: { fileName: 'plantilla.xlsx', fileBase64, decisions },
  })
}

export async function previewWorkbook(
  ctx: TestContext,
  cookie: string,
  workbook: ExcelJS.Workbook,
  decisions: ImportDecisions = {},
): Promise<ImportPreviewDto> {
  const response = await postPreview(ctx, cookie, workbook, decisions)
  assertStatus(response, 200, 'preview')
  return response.json<ImportPreviewDto>()
}

export async function previewRowForCookie(input: {
  fixture: PreviewFixture
  cookie: string
  sheet: ImportSheet
  values: Record<string, string>
  decisions?: ImportDecisions
}): Promise<ImportRowDto[]> {
  const { fixture, cookie, sheet, values, decisions = {} } = input
  const workbook = await getTemplateWorkbook(fixture.ctx, cookie)
  setTemplateRow(workbook, sheet, values, 5)
  const preview = await previewWorkbook(
    fixture.ctx,
    cookie,
    workbook,
    decisions,
  )
  return preview.rows
}

export async function previewSingleRow(
  fixture: PreviewFixture,
  sheet: ImportSheet,
  values: Record<string, string>,
  decisions: ImportDecisions = {},
): Promise<ImportRowDto[]> {
  return previewRowForCookie({
    fixture,
    cookie: fixture.requesterCookie,
    sheet,
    values,
    decisions,
  })
}

export function rowForKey(
  rows: ImportRowDto[],
  sheet: ImportSheet,
): ImportRowDto {
  const row = rows.find((item) => item.sheet === sheet)
  if (!row) throw new Error(`Missing row for ${sheet}`)
  return row
}
