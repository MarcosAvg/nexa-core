import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, createScopedUser } from './api-helpers.js'
import { sheetValues } from './filters-exports-fixtures.js'
import {
  commitMediaFile,
  fillMediaWorkbook,
  getMediaTemplateWorkbook,
  postMediaImport,
  previewMediaRows,
  setupMediaImportFixture,
  workbookBase64,
  type MediaImportCommitBody,
  type MediaImportFixture,
} from './media-import-fixtures.js'

let fixture: MediaImportFixture
let ctx: MediaImportFixture['ctx']
let adminCookie: string
let managerCookie: string

beforeAll(async () => {
  fixture = await setupMediaImportFixture()
  ctx = fixture.ctx
  adminCookie = fixture.adminCookie
  const manager = await createScopedUser(ctx, adminCookie, {
    email: 'media-import-manager@example.com',
    password: 'contraseña-media-1',
    roleName: 'Gestor medios importación',
    capabilities: ['media.manage'],
    scopeEntries: [{ kind: 'location', id: fixture.base.buildingId }],
  })
  managerCookie = manager.cookie
})

afterAll(async () => {
  await ctx.close()
})

it('rechaza a cuentas sin media.manage en todos los endpoints', async () => {
  const viewer = await createScopedUser(ctx, adminCookie, {
    email: 'media-import-viewer@example.com',
    password: 'contraseña-media-2',
    roleName: 'Solo ver medios importación',
    capabilities: ['media.view'],
  })
  const workbook = await getMediaTemplateWorkbook(ctx, adminCookie)
  fillMediaWorkbook(workbook, [{ tipo: fixture.typeA.name, folio: 'SCOPE-1' }])
  const fileBase64 = await workbookBase64(workbook)
  const calls: Array<{ url: string; payload: Record<string, unknown> }> = [
    {
      url: '/api/access-media/import/preview',
      payload: { fileName: 'medios.xlsx', fileBase64 },
    },
    {
      url: '/api/access-media/import/commit',
      payload: { fileName: 'medios.xlsx', fileBase64, selected: ['medios:5'] },
    },
    {
      url: '/api/access-media/import/report',
      payload: { fileName: 'medios.xlsx', fileBase64, selected: ['medios:5'] },
    },
  ]
  for (const call of calls) {
    const response = await postMediaImport(
      ctx,
      viewer.cookie,
      call.url,
      call.payload,
    )
    expect(response.statusCode).toBe(403)
  }
  const deniedTemplate = await ctx.app.inject({
    method: 'GET',
    url: '/api/access-media/import/template',
    headers: cookieHeaders(viewer.cookie),
  })
  expect(deniedTemplate.statusCode).toBe(403)
})

it('aplica alcance, tipos activos y plantilla del gestor', async () => {
  const template = await getMediaTemplateWorkbook(ctx, managerCookie)
  const catalogs = template.getWorksheet('Catálogos')
  expect(catalogs?.state).toBe('hidden')
  const values: string[] = []
  catalogs?.eachRow((row) =>
    row.eachCell((cell) => values.push(String(cell.value ?? ''))),
  )
  expect(values).toContain(fixture.typeA.name)
  expect(values).toContain(fixture.typeNoId.name)
  expect(values).not.toContain(fixture.typeNorth.name)
  expect(values).not.toContain(fixture.typeInactive.name)
  const mediaSheet = template.getWorksheet('Medios')
  expect(sheetValues(mediaSheet!).slice(3, 4)[0]).toEqual(
    expect.arrayContaining(['Tipo *', 'Folio']),
  )

  const scopedRows = await previewMediaRows(ctx, managerCookie, [
    { tipo: fixture.typeA.name, folio: 'SCOPE-2' },
    { tipo: fixture.typeNorth.name, folio: 'SCOPE-3' },
  ])
  expect(scopedRows[0]?.status).toBe('ready')
  expect(
    scopedRows[1]?.issues.some((item) => item.code === 'unknown_media_type'),
  ).toBe(true)
  const scopedWorkbook = await getMediaTemplateWorkbook(ctx, managerCookie)
  fillMediaWorkbook(scopedWorkbook, [
    { tipo: fixture.typeA.name, folio: 'SCOPE-2' },
    { tipo: fixture.typeNorth.name, folio: 'SCOPE-3' },
  ])
  const scopedFile = await workbookBase64(scopedWorkbook)
  const commitResponse = await commitMediaFile(ctx, managerCookie, scopedFile, [
    'medios:5',
  ])
  assertStatus(commitResponse, 200, 'manager media commit')
  expect(commitResponse.json<MediaImportCommitBody>().created).toBe(1)
})
