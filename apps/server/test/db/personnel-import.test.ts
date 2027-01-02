import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  commitPersonnelFile,
  countTable,
  personnelWorkbookWith,
  personImportValues,
  previewPersonnelFile,
  previewPersonnelRows,
  setupPersonnelImportFixture,
  workbookBase64,
  type PersonnelImportCommitBody,
  type PersonnelImportFixture,
  type PersonnelImportPreviewBody,
} from './personnel-import-fixtures.js'

let fixture: PersonnelImportFixture
let ctx: PersonnelImportFixture['ctx']
let adminCookie: string

beforeAll(async () => {
  fixture = await setupPersonnelImportFixture()
  ctx = fixture.ctx
  adminCookie = fixture.adminCookie
})

afterAll(async () => {
  await ctx.close()
})

async function verifyCreatedPerson(personId: string) {
  const person = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(person, 200, 'load imported person')
  const dto = person.json<{
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
    organizationalUnitId: string
    buildingId: string
    baseFloorId: string
    scheduleId: string
    floorAccess: Array<{ floorId: string; mediaTypeId: string }>
    specialAccesses: Array<{ specialAccessId: string; mediaTypeId: string }>
  }>()
  expect(dto).toMatchObject({
    firstName: 'Ana',
    lastName: 'Importada',
    email: 'ana.import@example.com',
    phone: '812 020 1182',
    organizationalUnitId: fixture.base.orgUnitId,
    buildingId: fixture.base.buildingId,
    baseFloorId: fixture.base.floorId,
    scheduleId: fixture.base.scheduleId,
  })
  expect(dto.floorAccess).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        floorId: fixture.base.floorId,
        mediaTypeId: fixture.base.mediaTypeId,
      }),
    ]),
  )
  expect(dto.specialAccesses).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        specialAccessId: fixture.base.specialAccessId,
        mediaTypeId: fixture.base.mediaTypeId,
      }),
    ]),
  )
  const audit = await ctx.db.execute(sql`
    select count(*)::int as count from public.audit_events
    where entity_type = 'personnel' and action = 'create'
      and entity_id = ${personId}
  `)
  expect((audit.rows[0] as { count: number }).count).toBeGreaterThanOrEqual(1)
}

it('previsualiza y crea personas y accesos directamente sin crear tiquets', async () => {
  const ticketsBefore = await countTable(ctx, 'tickets')
  const { fileBase64 } = await personnelWorkbookWith(ctx, adminCookie, [
    personImportValues(),
  ])
  const previewResponse = await previewPersonnelFile(
    ctx,
    adminCookie,
    fileBase64,
  )
  assertStatus(previewResponse, 200, 'personnel preview')
  const rows = previewResponse.json<PersonnelImportPreviewBody>().rows
  expect(rows).toHaveLength(1)
  expect(rows[0]).toMatchObject({
    key: 'creation:5',
    rowNumber: 5,
    status: 'ready',
  })
  expect(rows[0]?.details.entries).toEqual(
    expect.arrayContaining([{ label: 'Teléfono', value: '812 020 1182' }]),
  )
  expect(await countTable(ctx, 'tickets')).toBe(ticketsBefore)

  const commitResponse = await commitPersonnelFile(
    ctx,
    adminCookie,
    fileBase64,
    ['creation:5'],
  )
  assertStatus(commitResponse, 200, 'personnel commit')
  const result = commitResponse.json<PersonnelImportCommitBody>()
  expect(result).toMatchObject({ created: 1, failed: 0 })
  const personId = result.rows[0]?.personId
  expect(personId).toBeTruthy()
  await verifyCreatedPerson(personId as string)
  expect(await countTable(ctx, 'tickets')).toBe(ticketsBefore)
})

it('marca persona existente y duplicado dentro del archivo', async () => {
  const existingRows = await previewPersonnelRows(ctx, adminCookie, [
    personImportValues({
      Apellidos: 'Previo',
      Nombres: 'Existente',
      Correo: 'existente@example.com',
      'No. empleado': 'EX-1',
    }),
  ])
  expect(existingRows[0]?.status).toBe('error')
  expect(
    existingRows[0]?.issues.some(
      (item) =>
        item.code === 'person_already_exists' &&
        item.message === 'Ya existe una persona con datos similares',
    ),
  ).toBe(true)
  expect(existingRows[0]?.candidates.map((item) => item.id)).toContain(
    fixture.existingId,
  )

  const duplicateRows = await previewPersonnelRows(ctx, adminCookie, [
    personImportValues({
      Apellidos: 'Duplicada',
      Nombres: 'Fila',
      'No. empleado': 'DUP-1',
      Correo: 'dup1@example.com',
    }),
    personImportValues({
      Apellidos: 'Duplicada',
      Nombres: 'Fila',
      'No. empleado': 'DUP-2',
      Correo: 'dup2@example.com',
    }),
  ])
  for (const row of duplicateRows) {
    expect(row.status).toBe('error')
    expect(
      row.issues.some(
        (item) =>
          item.code === 'duplicate_in_file' &&
          item.message === 'La persona está duplicada en el archivo',
      ),
    ).toBe(true)
  }
})

it('valida catálogo y accesos y solo importa filas listas', async () => {
  const before = await countTable(ctx, 'personnel')
  const { fileBase64 } = await personnelWorkbookWith(ctx, adminCookie, [
    personImportValues({
      Apellidos: 'Valida',
      Nombres: 'Fila',
      'No. empleado': 'VAL-1',
      Correo: 'valida@example.com',
    }),
    personImportValues({
      Apellidos: 'Catalogo',
      Nombres: 'Malo',
      'Unidad organizacional': 'Unidad Inexistente',
      'No. empleado': 'CAT-1',
      Correo: 'catalogo@example.com',
    }),
    personImportValues({
      Apellidos: 'Acceso',
      Nombres: 'Malo',
      'Pisos Tarjeta RFID · Edificio Central': 'Piso Inexistente',
      'No. empleado': 'ACC-1',
      Correo: 'acceso@example.com',
    }),
  ])
  const previewResponse = await previewPersonnelFile(
    ctx,
    adminCookie,
    fileBase64,
  )
  assertStatus(previewResponse, 200, 'preview invalid rows')
  const rows = previewResponse.json<PersonnelImportPreviewBody>().rows
  expect(rows[0]?.status).toBe('ready')
  expect(rows[1]?.status).toBe('error')
  expect(
    rows[1]?.issues.some((item) => item.message.includes('Unidad Inexistente')),
  ).toBe(true)
  expect(rows[2]?.status).toBe('error')
  expect(
    rows[2]?.issues.some((item) => item.message.includes('Piso Inexistente')),
  ).toBe(true)

  const commitResponse = await commitPersonnelFile(
    ctx,
    adminCookie,
    fileBase64,
    ['creation:5', 'creation:6', 'creation:7'],
  )
  assertStatus(commitResponse, 200, 'commit mixed rows')
  expect(commitResponse.json<PersonnelImportCommitBody>()).toMatchObject({
    created: 1,
    failed: 2,
  })
  expect(await countTable(ctx, 'personnel')).toBe(before + 1)
})

it('reimportar la misma fila y claves inválidas no duplica personas', async () => {
  const values = personImportValues({
    Apellidos: 'Reimportada',
    Nombres: 'Fila',
    'No. empleado': 'REI-1',
    Correo: 'reimportada@example.com',
  })
  const { fileBase64 } = await personnelWorkbookWith(ctx, adminCookie, [values])
  const first = await commitPersonnelFile(ctx, adminCookie, fileBase64, [
    'creation:5',
  ])
  assertStatus(first, 200, 'first import')
  const personId = first.json<PersonnelImportCommitBody>().rows[0]?.personId
  const afterFirst = await countTable(ctx, 'personnel')

  const previewResponse = await previewPersonnelFile(
    ctx,
    adminCookie,
    fileBase64,
  )
  const rows = previewResponse.json<PersonnelImportPreviewBody>().rows
  expect(rows[0]?.status).toBe('error')
  expect(
    rows[0]?.issues.some((item) => item.code === 'person_already_exists'),
  ).toBe(true)
  expect(rows[0]?.candidates.map((item) => item.id)).toContain(personId)

  const repeated = await commitPersonnelFile(ctx, adminCookie, fileBase64, [
    'creation:5',
    'creation:999',
  ])
  assertStatus(repeated, 200, 'repeat import')
  expect(repeated.json<PersonnelImportCommitBody>()).toMatchObject({
    created: 0,
    failed: 2,
  })
  expect(await countTable(ctx, 'personnel')).toBe(afterFirst)
})

// Keep unused helper import referenced for the unused-file guard test in the report suite.
void workbookBase64

it('avisa personas candidatas y duplicados del archivo con una diferencia de caracter', async () => {
  const candidateRows = await previewPersonnelRows(ctx, adminCookie, [
    personImportValues({
      Apellidos: 'Previo',
      Nombres: 'Existenti',
      Correo: 'existente.typo@example.com',
      'No. empleado': 'EX-TYPO',
    }),
  ])
  expect(candidateRows[0]?.status).toBe('error')
  expect(
    candidateRows[0]?.issues.some(
      (item) =>
        item.code === 'person_already_exists' &&
        item.message === 'Ya existe una persona con datos similares',
    ),
  ).toBe(true)
  expect(candidateRows[0]?.candidates.map((item) => item.id)).toContain(
    fixture.existingId,
  )

  const duplicateRows = await previewPersonnelRows(ctx, adminCookie, [
    personImportValues({
      Apellidos: 'Tolerante',
      Nombres: 'Fila',
      'No. empleado': 'DUP-TOL-1',
      Correo: 'dup.tol1@example.com',
    }),
    personImportValues({
      Apellidos: 'Tolerante',
      Nombres: 'Filo',
      'No. empleado': 'DUP-TOL-2',
      Correo: 'dup.tol2@example.com',
    }),
  ])
  for (const row of duplicateRows) {
    expect(row.status).toBe('error')
    expect(
      row.issues.some(
        (item) =>
          item.code === 'duplicate_in_file' &&
          item.message === 'La persona está duplicada en el archivo',
      ),
    ).toBe(true)
  }
})
