import { sql } from 'drizzle-orm'
import ExcelJS from 'exceljs'

import {
  HEADER_ROW,
  normalizeHeader,
  type ImportSheet,
} from '../../src/tickets/import/contract.js'
import { expect } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createScopedUser,
  setupAdmin,
} from './api-helpers.js'
import {
  createBaseStructure,
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

export type PersonnelImportFixture = {
  ctx: TestContext
  adminCookie: string
  base: BaseStructure
  north: { buildingId: string; floorId: string; orgUnitId: string }
  existingId: string
  northPersonId: string
}

async function postId(
  ctx: TestContext,
  cookie: string,
  url: string,
  payload: Record<string, unknown>,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url,
    headers: cookieHeaders(cookie),
    payload,
  })
  assertStatus(response, 201, url)
  return response.json<{ id: string }>().id
}

async function createNorthStructure(ctx: TestContext, cookie: string) {
  const buildingId = await postId(ctx, cookie, '/api/buildings', {
    name: 'Edificio Norte',
  })
  const orgUnitId = await postId(ctx, cookie, '/api/organizational-units', {
    name: 'Operaciones Norte',
  })
  const floorId = await postId(ctx, cookie, '/api/floors', {
    buildingId,
    name: 'Piso A',
  })
  return { buildingId, floorId, orgUnitId }
}

export async function setupPersonnelImportFixture(): Promise<PersonnelImportFixture> {
  const ctx = await prepareTestDatabase()
  const adminCookie = await setupAdmin(ctx)
  const base = await createBaseStructure(ctx, adminCookie)
  const north = await createNorthStructure(ctx, adminCookie)
  const existingId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Existente',
    lastName: 'Previo',
    email: 'existente@example.com',
    employeeNumber: 'EX-1',
  })
  const northPersonId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Norte',
    lastName: 'Ajeno',
    email: 'norte.ajeno@example.com',
    employeeNumber: 'NOR-1',
    buildingId: north.buildingId,
    baseFloorId: north.floorId,
    organizationalUnitId: north.orgUnitId,
  })
  return { ctx, adminCookie, base, north, existingId, northPersonId }
}

export function personImportValues(
  overrides: Record<string, string> = {},
): Record<string, string> {
  return {
    Apellidos: 'Importada',
    Nombres: 'Ana',
    'No. empleado': 'IMP-1',
    Correo: 'ana.import@example.com',
    Teléfono: '812 020 1182',
    'Unidad organizacional': 'Dirección General',
    Edificio: 'Edificio Central',
    'Piso base': 'Piso 1',
    'Área o equipo': 'Seguridad',
    'Puesto o función': 'Guardia',
    'Pisos Tarjeta RFID · Edificio Central': 'Piso 1',
    'Accesos especiales Tarjeta RFID · Edificio Central': 'Estacionamiento',
    Horario: 'Lunes a viernes',
    'Hora de entrada': '08:00',
    'Hora de salida': '17:00',
    ...overrides,
  }
}

export async function getPersonnelTemplateWorkbook(
  ctx: TestContext,
  cookie: string,
): Promise<ExcelJS.Workbook> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel/import/template',
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, 'personnel import template')
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(Uint8Array.from(response.rawPayload).buffer)
  return workbook
}

export function setPersonnelRow(
  workbook: ExcelJS.Workbook,
  values: Record<string, string>,
  rowNumber = 5,
): void {
  const sheetKey: ImportSheet = 'creation'
  const sheet = workbook.getWorksheet('Altas')
  if (!sheet) throw new Error('Missing sheet Altas')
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

export function fillPersonnelWorkbook(
  workbook: ExcelJS.Workbook,
  rows: Array<Record<string, string>>,
): void {
  rows.forEach((values, index) => {
    setPersonnelRow(workbook, values, 5 + index)
  })
}

export async function workbookBase64(
  workbook: ExcelJS.Workbook,
): Promise<string> {
  const data = await workbook.xlsx.writeBuffer()
  return Buffer.from(new Uint8Array(data)).toString('base64')
}

export async function countTable(
  ctx: TestContext,
  table: 'personnel' | 'tickets',
): Promise<number> {
  const result = await ctx.db.execute(
    sql.raw(`select count(*)::int as count from public.${table}`),
  )
  return (result.rows[0] as { count: number }).count
}

export type PersonnelImportRow = {
  key: string
  rowNumber: number
  status: 'ready' | 'error'
  summary: string
  issues: Array<{ code: string; severity: string; message: string }>
  candidates: Array<{ id: string }>
  details: { entries: Array<{ label: string; value: string }> }
}

export type PersonnelImportPreviewBody = { rows: PersonnelImportRow[] }

export type PersonnelImportCommitBody = {
  created: number
  failed: number
  rows: Array<{
    key: string
    rowNumber: number
    status: string
    personId?: string
    message?: string
  }>
}

export function postImportJson(
  ctx: TestContext,
  cookie: string,
  url: string,
  payload: Record<string, unknown>,
) {
  return ctx.app.inject({
    method: 'POST',
    url,
    headers: cookieHeaders(cookie),
    payload,
  })
}

export async function personnelWorkbookWith(
  ctx: TestContext,
  cookie: string,
  rows: Array<Record<string, string>>,
) {
  const workbook = await getPersonnelTemplateWorkbook(ctx, cookie)
  fillPersonnelWorkbook(workbook, rows)
  return { workbook, fileBase64: await workbookBase64(workbook) }
}

export function previewPersonnelFile(
  ctx: TestContext,
  cookie: string,
  fileBase64: string,
  fileName = 'plantilla.xlsx',
) {
  return postImportJson(ctx, cookie, '/api/personnel/import/preview', {
    fileName,
    fileBase64,
  })
}

export async function previewPersonnelRows(
  ctx: TestContext,
  cookie: string,
  rows: Array<Record<string, string>>,
): Promise<PersonnelImportRow[]> {
  const { fileBase64 } = await personnelWorkbookWith(ctx, cookie, rows)
  const response = await previewPersonnelFile(ctx, cookie, fileBase64)
  assertStatus(response, 200, 'personnel preview')
  return response.json<PersonnelImportPreviewBody>().rows
}

export function commitPersonnelFile(
  ctx: TestContext,
  cookie: string,
  fileBase64: string,
  selected: string[],
) {
  return postImportJson(ctx, cookie, '/api/personnel/import/commit', {
    fileName: 'plantilla.xlsx',
    fileBase64,
    selected,
  })
}

export async function expectForbiddenWithoutManage(
  ctx: TestContext,
  adminCookie: string,
  fileBase64: string,
  buildingId: string,
): Promise<void> {
  const requester = await createScopedUser(ctx, adminCookie, {
    email: 'import-no-manage@example.com',
    password: 'contraseña-import-10',
    roleName: 'Solo tiquets importación',
    capabilities: ['tickets.create'],
    scopeEntries: [{ kind: 'location', id: buildingId }],
  })
  const template = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel/import/template',
    headers: cookieHeaders(requester.cookie),
  })
  assertStatus(template, 403, 'template forbidden')
  const calls: Array<{ url: string; payload: Record<string, unknown> }> = [
    {
      url: '/api/personnel/import/preview',
      payload: { fileName: 'plantilla.xlsx', fileBase64 },
    },
    {
      url: '/api/personnel/import/commit',
      payload: {
        fileName: 'plantilla.xlsx',
        fileBase64,
        selected: ['creation:5'],
      },
    },
    {
      url: '/api/personnel/import/report',
      payload: {
        fileName: 'plantilla.xlsx',
        fileBase64,
        selected: ['creation:5'],
      },
    },
  ]
  for (const call of calls) {
    const response = await postImportJson(
      ctx,
      requester.cookie,
      call.url,
      call.payload,
    )
    expect(response.statusCode).toBe(403)
  }
}
