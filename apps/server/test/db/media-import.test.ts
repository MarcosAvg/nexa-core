import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import { loadWorkbook, sheetValues } from './filters-exports-fixtures.js'
import {
  commitMediaFile,
  conflictMediaRows,
  countTable,
  fillMediaWorkbook,
  getMediaTemplateWorkbook,
  postMediaImport,
  previewMediaRows,
  previewMediaWorkbook,
  setMediaRow,
  setupMediaImportFixture,
  workbookBase64,
  type MediaImportCommitBody,
  type MediaImportFixture,
} from './media-import-fixtures.js'

let fixture: MediaImportFixture
let ctx: MediaImportFixture['ctx']
let adminCookie: string

beforeAll(async () => {
  fixture = await setupMediaImportFixture()
  ctx = fixture.ctx
  adminCookie = fixture.adminCookie
})

afterAll(async () => {
  await ctx.close()
})

async function workbookWith(rows: Array<{ tipo?: string; folio?: string }>) {
  const workbook = await getMediaTemplateWorkbook(ctx, adminCookie)
  fillMediaWorkbook(workbook, rows)
  return { workbook, fileBase64: await workbookBase64(workbook) }
}

async function getMedia(id: string, cookie = adminCookie) {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${id}`,
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, 'get media')
  return response.json<{
    id: string
    mediaTypeId: string
    mediaTypeName: string
    identifier: string | null
    status: string
    assignedPersonId: string | null
  }>()
}

async function verifyAvailableMedia(ids: Array<string | undefined>) {
  for (const id of ids) {
    if (!id) continue
    const media = await getMedia(id)
    expect(media).toMatchObject({
      status: 'available',
      assignedPersonId: null,
    })
  }
}

it('previsualiza y crea medios disponibles con o sin folio según el tipo', async () => {
  const before = await countTable(ctx, 'access_media')
  const existingBefore = await getMedia(fixture.existingId)
  const rows = await previewMediaRows(ctx, adminCookie, [
    { tipo: fixture.typeA.name, folio: 'IMP-A-1' },
    { tipo: fixture.typeNoId.name, folio: '' },
    { tipo: fixture.typeB.name, folio: 'IMP-A-1' },
  ])
  expect(rows.map((row) => row.key)).toEqual([
    'medios:5',
    'medios:6',
    'medios:7',
  ])
  expect(rows.every((row) => row.status === 'ready')).toBe(true)
  expect(rows[0]).toMatchObject({
    mediaTypeId: fixture.typeA.id,
    mediaTypeName: fixture.typeA.name,
    identifier: 'IMP-A-1',
  })
  expect(rows[1]).toMatchObject({
    mediaTypeId: fixture.typeNoId.id,
    identifier: null,
  })
  expect(rows[2]).toMatchObject({
    mediaTypeId: fixture.typeB.id,
    identifier: 'IMP-A-1',
  })

  const { fileBase64 } = await workbookWith([
    { tipo: fixture.typeA.name, folio: 'IMP-A-1' },
    { tipo: fixture.typeNoId.name, folio: '' },
    { tipo: fixture.typeB.name, folio: 'IMP-A-1' },
  ])
  const commitResponse = await commitMediaFile(ctx, adminCookie, fileBase64, [
    'medios:5',
    'medios:6',
    'medios:7',
  ])
  assertStatus(commitResponse, 200, 'media commit')
  const result = commitResponse.json<MediaImportCommitBody>()
  expect(result).toMatchObject({ created: 3, failed: 0 })
  const ids = result.rows.map((row) => row.mediaId).filter(Boolean)
  expect(ids).toHaveLength(3)
  await verifyAvailableMedia(ids)
  const first = await getMedia(ids[0] as string)
  expect(first).toMatchObject({
    mediaTypeId: fixture.typeA.id,
    identifier: 'IMP-A-1',
  })
  expect(await getMedia(fixture.existingId)).toEqual(existingBefore)
  expect(await countTable(ctx, 'access_media')).toBe(before + 3)
  const audit = await ctx.db.execute(sql`
    select count(*)::int as count from public.audit_events
    where entity_type = 'access_media' and action = 'created'
      and entity_id::text in (
        select jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)
      )
  `)
  expect((audit.rows[0] as { count: number }).count).toBe(3)
})

it('reporta conflictos y solo importa filas listas', async () => {
  const rows = await previewMediaRows(
    ctx,
    adminCookie,
    conflictMediaRows(fixture),
  )
  expect(rows[0]?.status).toBe('ready')
  expect(rows[1]?.issues).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        code: 'unknown_media_type',
        message: 'No se encontró un tipo de medio activo con ese nombre',
      }),
    ]),
  )
  expect(rows[2]?.issues).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        code: 'missing_identifier',
        message: 'El tipo de medio requiere folio',
      }),
    ]),
  )
  expect(
    rows[3]?.issues.some((item) => item.code === 'duplicate_in_file'),
  ).toBe(true)
  expect(
    rows[4]?.issues.some((item) => item.code === 'duplicate_in_file'),
  ).toBe(true)
  expect(rows[5]?.issues).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        code: 'identifier_taken',
        message: 'Ya existe un medio con ese folio en este tipo',
      }),
    ]),
  )
  expect(rows[6]?.status).toBe('ready')
  expect(
    rows[7]?.issues.some((item) => item.code === 'unknown_media_type'),
  ).toBe(true)
})

it('genera reporte sin crear medios y omite filas ya existentes al reimportar', async () => {
  const before = await countTable(ctx, 'access_media')
  const { fileBase64 } = await workbookWith(conflictMediaRows(fixture))
  const report = await postMediaImport(
    ctx,
    adminCookie,
    '/api/access-media/import/report',
    { fileName: 'medios.xlsx', fileBase64, selected: ['medios:5'] },
  )
  assertStatus(report, 200, 'media report')
  expect(report.headers['content-type']).toContain('spreadsheetml')
  expect(report.headers['content-disposition']).toContain(
    'Reporte_Conflictos_Importacion_Medios_',
  )
  const reportBook = await loadWorkbook(report.rawPayload)
  expect(reportBook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Resumen',
    'Detalle',
  ])
  expect(sheetValues(reportBook.getWorksheet('Resumen')!)).toContainEqual([
    'Total de filas',
    '8',
  ])
  expect(await countTable(ctx, 'access_media')).toBe(before)

  const commitResponse = await commitMediaFile(ctx, adminCookie, fileBase64, [
    'medios:5',
    'medios:6',
    'medios:7',
    'medios:11',
  ])
  assertStatus(commitResponse, 200, 'commit selected media rows')
  expect(commitResponse.json<MediaImportCommitBody>()).toMatchObject({
    created: 2,
    failed: 2,
  })
  expect(await countTable(ctx, 'access_media')).toBe(before + 2)

  const repeated = await commitMediaFile(ctx, adminCookie, fileBase64, [
    'medios:5',
  ])
  assertStatus(repeated, 200, 'reimport media')
  expect(repeated.json<MediaImportCommitBody>()).toMatchObject({
    created: 0,
    failed: 1,
  })
})

it('valida archivos inválidos y límites de filas', async () => {
  const wrongExtension = await postMediaImport(
    ctx,
    adminCookie,
    '/api/access-media/import/preview',
    { fileName: 'medios.txt', fileBase64: 'AAAA' },
  )
  expect(wrongExtension.statusCode).toBe(400)
  const emptyFile = await postMediaImport(
    ctx,
    adminCookie,
    '/api/access-media/import/preview',
    { fileName: 'medios.xlsx', fileBase64: '' },
  )
  expect(emptyFile.statusCode).toBe(400)
  const corrupt = await postMediaImport(
    ctx,
    adminCookie,
    '/api/access-media/import/preview',
    { fileName: 'medios.xlsx', fileBase64: 'AAAA' },
  )
  expect(corrupt.statusCode).toBe(422)

  const many = await getMediaTemplateWorkbook(ctx, adminCookie)
  for (let index = 0; index < 501; index += 1) {
    setMediaRow(
      many,
      { tipo: fixture.typeA.name, folio: `MANY-${index}` },
      5 + index,
    )
  }
  const tooMany = await previewMediaWorkbook(ctx, adminCookie, many)
  expect(tooMany.statusCode).toBe(422)
})
