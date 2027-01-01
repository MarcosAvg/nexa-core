import { sql } from 'drizzle-orm'
import ExcelJS from 'exceljs'

import {
  HEADER_ROW,
  normalizeHeader,
} from '../../src/tickets/import/contract.js'
import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  createBaseStructure,
  createMedia,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

export type MediaImportFixture = {
  ctx: TestContext
  adminCookie: string
  base: BaseStructure
  northBuildingId: string
  typeA: { id: string; name: string }
  typeB: { id: string; name: string }
  typeNoId: { id: string; name: string }
  typeInactive: { id: string; name: string }
  typeNorth: { id: string; name: string }
  existingId: string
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

async function createType(
  ctx: TestContext,
  cookie: string,
  input: { name: string; buildingIds: string[]; requiresIdentifier: boolean },
) {
  const id = await postId(ctx, cookie, '/api/media-types', {
    name: input.name,
    buildingIds: input.buildingIds,
    requiresIdentifier: input.requiresIdentifier,
    requiresResponsiva: false,
    requiresProgramming: false,
  })
  return { id, name: input.name }
}

export async function setupMediaImportFixture(): Promise<MediaImportFixture> {
  const ctx = await prepareTestDatabase()
  const adminCookie = await setupAdmin(ctx)
  const base = await createBaseStructure(ctx, adminCookie)
  const northBuildingId = await postId(ctx, adminCookie, '/api/buildings', {
    name: 'Edificio Norte',
  })
  const typeA = await createType(ctx, adminCookie, {
    name: 'Credencial A',
    buildingIds: [base.buildingId],
    requiresIdentifier: true,
  })
  const typeB = await createType(ctx, adminCookie, {
    name: 'Credencial B',
    buildingIds: [base.buildingId],
    requiresIdentifier: true,
  })
  const typeNoId = await createType(ctx, adminCookie, {
    name: 'Pegatina sin folio',
    buildingIds: [base.buildingId],
    requiresIdentifier: false,
  })
  const typeInactive = await createType(ctx, adminCookie, {
    name: 'Tipo Inactivo',
    buildingIds: [base.buildingId],
    requiresIdentifier: true,
  })
  const inactivePatch = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/media-types/${typeInactive.id}`,
    headers: cookieHeaders(adminCookie),
    payload: { isActive: false },
  })
  assertStatus(inactivePatch, 200, 'deactivate media type')
  const typeNorth = await createType(ctx, adminCookie, {
    name: 'Credencial Norte',
    buildingIds: [northBuildingId],
    requiresIdentifier: true,
  })
  const existingId = await createMedia(
    ctx,
    adminCookie,
    { ...base, mediaTypeId: typeA.id },
    { identifier: 'EXIST-1' },
  )
  return {
    ctx,
    adminCookie,
    base,
    northBuildingId,
    typeA,
    typeB,
    typeNoId,
    typeInactive,
    typeNorth,
    existingId,
  }
}

export async function getMediaTemplateWorkbook(
  ctx: TestContext,
  cookie: string,
): Promise<ExcelJS.Workbook> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/access-media/import/template',
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, 'media import template')
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(Uint8Array.from(response.rawPayload).buffer)
  return workbook
}

export function setMediaRow(
  workbook: ExcelJS.Workbook,
  values: { tipo?: string; folio?: string },
  rowNumber = 5,
): void {
  const sheet = workbook.getWorksheet('Medios')
  if (!sheet) throw new Error('Missing sheet Medios')
  const headers = new Map<string, number>()
  sheet.getRow(HEADER_ROW).eachCell((cell, col) => {
    if (cell.value !== null && cell.value !== undefined) {
      headers.set(normalizeHeader(String(cell.value)), col)
    }
  })
  const pairs: Array<[string, string | undefined]> = [
    ['tipo', values.tipo],
    ['folio', values.folio],
  ]
  for (const [label, value] of pairs) {
    if (value === undefined) continue
    const col = headers.get(label)
    if (!col) throw new Error(`Missing header ${label} on Medios`)
    sheet.getCell(rowNumber, col).value = value
  }
}

export function fillMediaWorkbook(
  workbook: ExcelJS.Workbook,
  rows: Array<{ tipo?: string; folio?: string }>,
): void {
  rows.forEach((values, index) => {
    setMediaRow(workbook, values, 5 + index)
  })
}

export async function workbookBase64(
  workbook: ExcelJS.Workbook,
): Promise<string> {
  const data = await workbook.xlsx.writeBuffer()
  return Buffer.from(new Uint8Array(data)).toString('base64')
}

export type MediaImportRow = {
  key: string
  rowNumber: number
  status: 'ready' | 'error'
  mediaTypeId: string | null
  mediaTypeName: string
  identifier: string | null
  issues: Array<{ code: string; severity: string; message: string }>
}

export type MediaImportCommitBody = {
  created: number
  failed: number
  rows: Array<{
    key: string
    rowNumber: number
    status: string
    mediaId?: string
    message?: string
  }>
}

export function postMediaImport(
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

export async function previewMediaWorkbook(
  ctx: TestContext,
  cookie: string,
  workbook: ExcelJS.Workbook,
  fileName = 'medios.xlsx',
) {
  const fileBase64 = await workbookBase64(workbook)
  return postMediaImport(ctx, cookie, '/api/access-media/import/preview', {
    fileName,
    fileBase64,
  })
}

export async function previewMediaRows(
  ctx: TestContext,
  cookie: string,
  rows: Array<{ tipo?: string; folio?: string }>,
): Promise<MediaImportRow[]> {
  const workbook = await getMediaTemplateWorkbook(ctx, cookie)
  fillMediaWorkbook(workbook, rows)
  const response = await previewMediaWorkbook(ctx, cookie, workbook)
  assertStatus(response, 200, 'media preview')
  return response.json<{ rows: MediaImportRow[] }>().rows
}

export function commitMediaFile(
  ctx: TestContext,
  cookie: string,
  fileBase64: string,
  selected: string[],
) {
  return postMediaImport(ctx, cookie, '/api/access-media/import/commit', {
    fileName: 'medios.xlsx',
    fileBase64,
    selected,
  })
}

export async function countTable(
  ctx: TestContext,
  table: 'access_media' | 'media_assignments',
): Promise<number> {
  const result = await ctx.db.execute(
    sql.raw(`select count(*)::int as count from public.${table}`),
  )
  return (result.rows[0] as { count: number }).count
}

export function conflictMediaRows(fixture: MediaImportFixture) {
  return [
    { tipo: fixture.typeA.name, folio: 'IMP-VAL-1' },
    { tipo: 'Tipo Falso', folio: 'X-1' },
    { tipo: fixture.typeA.name, folio: '' },
    { tipo: fixture.typeA.name, folio: 'IMP-DUP-1' },
    { tipo: fixture.typeA.name, folio: 'imp-dup-1' },
    { tipo: fixture.typeA.name, folio: 'EXIST-1' },
    { tipo: fixture.typeB.name, folio: 'EXIST-1' },
    { tipo: fixture.typeInactive.name, folio: 'X-2' },
  ]
}
