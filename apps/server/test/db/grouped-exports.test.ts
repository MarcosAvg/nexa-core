import type ExcelJS from 'exceljs'
import JSZip from 'jszip'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, createScopedUser, setupAdmin } from './api-helpers.js'
import { assignMedia } from './api-domain-helpers.js'
import { addDirectoryContact } from './directory-test-helpers.js'
import {
  get,
  loadWorkbook,
  seedFixture,
  sheetValues,
  type FilterExportFixture,
} from './filters-exports-fixtures.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'
import {
  configureReferenceMediaTypes,
  createEntry,
  defaultReasonId,
} from './provisional-access-fixtures.js'

let ctx: TestContext
let adminCookie: string
let f: FilterExportFixture
let pendingViewerCookie: string
let provisionalViewerCookie: string
let directoryViewerCookie: string
let deniedCookie: string

type BookEntry = { name: string; book: ExcelJS.Workbook }

async function scopedCookie(
  email: string,
  password: string,
  roleName: string,
  capabilities: string[],
) {
  const user = await createScopedUser(ctx, adminCookie, {
    email,
    password,
    roleName,
    capabilities,
    scopeEntries: [{ kind: 'location', id: f.base.buildingId }],
  })
  return user.cookie
}

async function seedExportData() {
  await assignMedia(ctx, adminCookie, f.secondMediaId, f.betoId)
  await configureReferenceMediaTypes(ctx, adminCookie, f.base.buildingId, [
    f.base.mediaTypeId,
  ])
  await configureReferenceMediaTypes(ctx, adminCookie, f.second.buildingId, [
    f.second.mediaTypeId,
  ])
  const reasonId = await defaultReasonId(ctx, adminCookie)
  const anaEntry = await createEntry(ctx, adminCookie, {
    personId: f.anaId,
    buildingId: f.base.buildingId,
    floorId: f.base.floorId,
    reasonId,
  })
  assertStatus(anaEntry, 201, 'create base provisional entry')
  const betoEntry = await createEntry(ctx, adminCookie, {
    personId: f.betoId,
    buildingId: f.second.buildingId,
    floorId: f.second.floorId,
    reasonId,
  })
  assertStatus(betoEntry, 201, 'create north provisional entry')
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.anaId),
    201,
    'add base contact',
  )
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.betoId),
    201,
    'add north contact',
  )
}

async function seedViewers() {
  pendingViewerCookie = await scopedCookie(
    'viewer.pending.zip@example.com',
    'contraseña-pending-zip-1',
    'Visor pendientes zip',
    ['tickets.view'],
  )
  provisionalViewerCookie = await scopedCookie(
    'viewer.provisional.zip@example.com',
    'contraseña-provisional-zip-1',
    'Visor provisional zip',
    ['provisional_access.view'],
  )
  directoryViewerCookie = await scopedCookie(
    'viewer.directory.zip@example.com',
    'contraseña-directory-zip-1',
    'Visor directorio zip',
    ['personnel.view'],
  )
  const denied = await createScopedUser(ctx, adminCookie, {
    email: 'viewer.denied.exports@example.com',
    password: 'contraseña-denied-exports-1',
    roleName: 'Sin exportaciones',
    capabilities: ['catalogs.view'],
  })
  deniedCookie = denied.cookie
}

function columnValues(sheet: ExcelJS.Worksheet, column = 0): string[] {
  return sheetValues(sheet)
    .slice(4)
    .map((row) => row[column] ?? '')
}

async function zipBooks(payload: Buffer): Promise<BookEntry[]> {
  const archive = await JSZip.loadAsync(payload)
  const names = Object.keys(archive.files).filter(
    (name) => !archive.files[name]?.dir && name.endsWith('.xlsx'),
  )
  const entries: BookEntry[] = []
  for (const name of names) {
    const file = archive.file(name)
    if (!file) continue
    const book = await loadWorkbook(await file.async('nodebuffer'))
    entries.push({ name, book })
  }
  return entries
}

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  f = await seedFixture(ctx, adminCookie)
  await seedExportData()
  await seedViewers()
})

afterAll(async () => {
  await ctx.close()
})

it('exporta por entregar por unidad en libro y zip con alcance', async () => {
  const grouped = await get(
    ctx,
    '/api/pending-deliveries/export?group=unit',
    adminCookie,
  )
  assertStatus(grouped, 200, 'pending grouped export')
  const groupedBook = await loadWorkbook(grouped.rawPayload)
  expect(groupedBook.worksheets.map((sheet) => sheet.name)).toEqual(
    expect.arrayContaining(['Dirección General', 'Operaciones Norte']),
  )

  const zipped = await get(
    ctx,
    '/api/pending-deliveries/export?group=unit&format=zip',
    adminCookie,
  )
  assertStatus(zipped, 200, 'pending zip export')
  expect(zipped.headers['content-type']).toContain('application/zip')
  expect(zipped.headers['content-disposition']).toMatch(/Por_Entregar_.*\.zip/)
  const books = await zipBooks(zipped.rawPayload)
  expect(books).toHaveLength(2)
  const base = books.find((entry) => entry.name.includes('Direccion_General'))
  const north = books.find((entry) => entry.name.includes('Operaciones_Norte'))
  expect(columnValues(base!.book.getWorksheet('Por entregar')!)).toEqual([
    'Ana Exportable',
  ])
  expect(columnValues(north!.book.getWorksheet('Por entregar')!)).toEqual([
    'Beto Norteño',
  ])

  const scoped = await get(
    ctx,
    '/api/pending-deliveries/export?group=unit&format=zip',
    pendingViewerCookie,
  )
  assertStatus(scoped, 200, 'pending scoped zip')
  const scopedBooks = await zipBooks(scoped.rawPayload)
  expect(scopedBooks).toHaveLength(1)
  expect(scopedBooks[0]?.name).toContain('Direccion_General')
})

it('valida opciones y permisos de exportaciones operativas', async () => {
  for (const url of [
    '/api/pending-deliveries/export?format=zip',
    '/api/provisional-access/entries/export?format=zip',
    '/api/directory-contacts/export?format=zip',
  ]) {
    const response = await get(ctx, url, adminCookie)
    expect(response.statusCode).toBe(400)
  }
  for (const url of [
    '/api/pending-deliveries/export?group=unit&format=zip',
    '/api/provisional-access/entries/export?group=unit&format=zip',
    '/api/directory-contacts/export?group=unit&format=zip',
  ]) {
    const response = await get(ctx, url, deniedCookie)
    expect(response.statusCode).toBe(403)
  }
})

it('exporta acceso provisional por unidad en zip con tres hojas', async () => {
  const zipped = await get(
    ctx,
    '/api/provisional-access/entries/export?group=unit&format=zip',
    adminCookie,
  )
  assertStatus(zipped, 200, 'provisional zip export')
  expect(zipped.headers['content-type']).toContain('application/zip')
  expect(zipped.headers['content-disposition']).toMatch(
    /Acceso_Provisional_.*\.zip/,
  )
  const books = await zipBooks(zipped.rawPayload)
  expect(books).toHaveLength(2)
  const base = books.find((entry) => entry.name.includes('Direccion_General'))
  const north = books.find((entry) => entry.name.includes('Operaciones_Norte'))
  expect(base?.book.worksheets.map((sheet) => sheet.name)).toEqual([
    'Evidencia',
    'Reincidencia',
    'Detalle',
  ])
  expect(columnValues(base!.book.getWorksheet('Detalle')!)).toEqual([
    'Ana Exportable',
  ])
  expect(columnValues(north!.book.getWorksheet('Detalle')!)).toEqual([
    'Beto Norteño',
  ])

  const filtered = await get(
    ctx,
    `/api/provisional-access/entries/export?group=unit&format=zip&buildingId=${f.base.buildingId}`,
    adminCookie,
  )
  assertStatus(filtered, 200, 'provisional filtered zip')
  const filteredBooks = await zipBooks(filtered.rawPayload)
  expect(filteredBooks).toHaveLength(1)
  expect(columnValues(filteredBooks[0]!.book.getWorksheet('Detalle')!)).toEqual(
    ['Ana Exportable'],
  )

  const scoped = await get(
    ctx,
    '/api/provisional-access/entries/export?group=unit&format=zip',
    provisionalViewerCookie,
  )
  assertStatus(scoped, 200, 'provisional scoped zip')
  const scopedBooks = await zipBooks(scoped.rawPayload)
  expect(scopedBooks).toHaveLength(1)
  expect(scopedBooks[0]?.name).toContain('Direccion_General')
})

it('exporta directorio por unidad en libro y zip con filtros y alcance', async () => {
  const grouped = await get(
    ctx,
    '/api/directory-contacts/export?group=unit',
    adminCookie,
  )
  assertStatus(grouped, 200, 'directory grouped export')
  expect(grouped.headers['content-type']).toContain('spreadsheetml')
  const groupedBook = await loadWorkbook(grouped.rawPayload)
  const names = groupedBook.worksheets.map((sheet) => sheet.name)
  expect(names).toEqual(
    expect.arrayContaining(['Dirección General', 'Operaciones Norte']),
  )
  expect(columnValues(groupedBook.getWorksheet('Dirección General')!)).toEqual([
    'Ana',
  ])
  expect(columnValues(groupedBook.getWorksheet('Operaciones Norte')!)).toEqual([
    'Beto',
  ])

  const filtered = await get(
    ctx,
    `/api/directory-contacts/export?group=unit&buildingId=${f.base.buildingId}`,
    adminCookie,
  )
  const filteredBook = await loadWorkbook(filtered.rawPayload)
  expect(filteredBook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Dirección General',
  ])

  const zipped = await get(
    ctx,
    '/api/directory-contacts/export?group=unit&format=zip',
    adminCookie,
  )
  assertStatus(zipped, 200, 'directory zip export')
  expect(zipped.headers['content-type']).toContain('application/zip')
  const books = await zipBooks(zipped.rawPayload)
  expect(books).toHaveLength(2)

  const scoped = await get(
    ctx,
    '/api/directory-contacts/export?group=unit&format=zip',
    directoryViewerCookie,
  )
  assertStatus(scoped, 200, 'directory scoped zip')
  const scopedBooks = await zipBooks(scoped.rawPayload)
  expect(scopedBooks).toHaveLength(1)
  expect(scopedBooks[0]?.name).toContain('Direccion_General')
  expect(
    columnValues(scopedBooks[0]!.book.getWorksheet('Directorio de contactos')!),
  ).toEqual(['Ana'])
})
