import type ExcelJS from 'exceljs'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, createScopedUser } from './api-helpers.js'
import { loadWorkbook, sheetValues } from './filters-exports-fixtures.js'
import {
  commitPersonnelFile,
  countTable,
  expectForbiddenWithoutManage,
  fillPersonnelWorkbook,
  getPersonnelTemplateWorkbook,
  personImportValues,
  personnelWorkbookWith,
  postImportJson,
  previewPersonnelFile,
  previewPersonnelRows,
  setPersonnelRow,
  setupPersonnelImportFixture,
  workbookBase64,
  type PersonnelImportCommitBody,
  type PersonnelImportFixture,
  type PersonnelImportPreviewBody,
} from './personnel-import-fixtures.js'

let fixture: PersonnelImportFixture
let ctx: PersonnelImportFixture['ctx']
let adminCookie: string
let managerCookie: string

beforeAll(async () => {
  fixture = await setupPersonnelImportFixture()
  ctx = fixture.ctx
  adminCookie = fixture.adminCookie
  const manager = await createScopedUser(ctx, adminCookie, {
    email: 'import-manager@example.com',
    password: 'contraseña-import-11',
    roleName: 'Gestor importación',
    capabilities: ['personnel.manage'],
    scopeEntries: [{ kind: 'location', id: fixture.base.buildingId }],
  })
  managerCookie = manager.cookie
})

afterAll(async () => {
  await ctx.close()
})

function catalogsSheet(workbook: ExcelJS.Workbook) {
  const sheet = workbook.getWorksheet('Catálogos')
  if (!sheet) throw new Error('Missing Catálogos sheet')
  return sheet
}

it('aplica alcance del gestor al previsualizar, importar y reportar', async () => {
  const workbook = await getPersonnelTemplateWorkbook(ctx, managerCookie)
  fillPersonnelWorkbook(workbook, [
    personImportValues({
      Apellidos: 'Gestora',
      Nombres: 'Fila',
      'No. empleado': 'GES-1',
      Correo: 'gestora@example.com',
    }),
    personImportValues({
      Apellidos: 'Ajeno',
      Nombres: 'Norte',
      'No. empleado': 'NOR-2',
      Correo: 'norte.ajeno@example.com',
      Edificio: 'Edificio Norte',
      'Piso base': 'Piso A',
      'Pisos Tarjeta RFID · Edificio Central': '',
      'Accesos especiales Tarjeta RFID · Edificio Central': '',
    }),
  ])
  const fileBase64 = await workbookBase64(workbook)
  const previewResponse = await previewPersonnelFile(
    ctx,
    managerCookie,
    fileBase64,
  )
  assertStatus(previewResponse, 200, 'manager preview')
  const rows = previewResponse.json<PersonnelImportPreviewBody>().rows
  expect(rows[0]?.status).toBe('ready')
  expect(rows[1]?.status).toBe('error')
  expect(
    rows[1]?.issues.some(
      (item) =>
        item.code === 'out_of_scope' &&
        item.message === 'El edificio o la unidad están fuera de alcance',
    ),
  ).toBe(true)

  const commitResponse = await commitPersonnelFile(
    ctx,
    managerCookie,
    fileBase64,
    ['creation:5'],
  )
  assertStatus(commitResponse, 200, 'manager commit')
  expect(commitResponse.json<PersonnelImportCommitBody>().created).toBe(1)

  const report = await postImportJson(
    ctx,
    managerCookie,
    '/api/personnel/import/report',
    { fileName: 'plantilla.xlsx', fileBase64, selected: ['creation:5'] },
  )
  assertStatus(report, 200, 'manager report')
  const reportBook = await loadWorkbook(report.rawPayload)
  const detailText = sheetValues(reportBook.getWorksheet('Detalle')!)
    .map((row) => row.join(' '))
    .join(' | ')
  expect(detailText).not.toContain('Ajeno')
  expect(detailText).toContain('Gestora')
})

it('limita la plantilla al alcance y rechaza cuentas sin personnel.manage', async () => {
  const scopedTemplate = await getPersonnelTemplateWorkbook(ctx, managerCookie)
  const catalogs = sheetValues(catalogsSheet(scopedTemplate))
    .map((row) => row.join(' '))
    .join(' | ')
  expect(catalogs).toContain('Edificio Central')
  expect(catalogs).not.toContain('Edificio Norte')
  const { fileBase64 } = await personnelWorkbookWith(ctx, adminCookie, [
    personImportValues(),
  ])
  await expectForbiddenWithoutManage(
    ctx,
    adminCookie,
    fileBase64,
    fixture.base.buildingId,
  )
})

it('genera reporte de conflictos sin crear personas y valida archivos', async () => {
  const before = await countTable(ctx, 'personnel')
  const { fileBase64 } = await personnelWorkbookWith(ctx, adminCookie, [
    personImportValues({
      Apellidos: 'Reporte',
      Nombres: 'Valida',
      'No. empleado': 'REP-1',
      Correo: 'reporte@example.com',
    }),
    personImportValues({ Apellidos: '', Nombres: 'Incompleta' }),
  ])
  const response = await postImportJson(
    ctx,
    adminCookie,
    '/api/personnel/import/report',
    { fileName: 'plantilla.xlsx', fileBase64, selected: ['creation:5'] },
  )
  assertStatus(response, 200, 'personnel report')
  expect(response.headers['content-type']).toContain('spreadsheetml')
  expect(response.headers['content-disposition']).toContain(
    'Reporte_Conflictos_Importacion_Personal_',
  )
  const book = await loadWorkbook(response.rawPayload)
  expect(book.worksheets.map((sheet) => sheet.name)).toEqual([
    'Resumen',
    'Detalle',
  ])
  const summary = sheetValues(book.getWorksheet('Resumen')!)
  expect(summary).toContainEqual(['Total de filas', '2'])
  const detail = sheetValues(book.getWorksheet('Detalle')!)
  expect(detail.map((row) => row.join(' ')).join(' | ')).toContain('Apellidos')
  expect(await countTable(ctx, 'personnel')).toBe(before)

  const invalidFile = await previewPersonnelFile(
    ctx,
    adminCookie,
    'AAAA',
    'plantilla.txt',
  )
  expect(invalidFile.statusCode).toBe(400)
  const emptyFile = await previewPersonnelFile(ctx, adminCookie, '')
  expect(emptyFile.statusCode).toBe(400)

  const many = await getPersonnelTemplateWorkbook(ctx, adminCookie)
  for (let index = 0; index < 501; index += 1) {
    setPersonnelRow(many, { Apellidos: `Persona ${index}` }, 5 + index)
  }
  const tooMany = await previewPersonnelFile(
    ctx,
    adminCookie,
    await workbookBase64(many),
  )
  expect(tooMany.statusCode).toBe(422)
})

it('bloquea candidato fuera de alcance sin mostrar sus datos', async () => {
  const rows = await previewPersonnelRows(ctx, managerCookie, [
    personImportValues({
      Apellidos: 'Ajeno',
      Nombres: 'Norte',
      Correo: 'norte.ajeno@example.com',
      'No. empleado': 'NOR-1',
    }),
  ])
  expect(rows[0]?.status).toBe('error')
  expect(
    rows[0]?.issues.some((item) => item.code === 'person_already_exists'),
  ).toBe(true)
  expect(rows[0]?.candidates).toEqual([])
})
