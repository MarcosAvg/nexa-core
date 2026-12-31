import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, createScopedUser } from './api-helpers.js'
import { assignMedia, createMedia, createPerson } from './api-domain-helpers.js'
import {
  adminPost,
  getTemplateWorkbook,
  previewRowForCookie,
  previewSingleRow,
  previewWorkbook,
  rowForKey,
  setTemplateRow,
  setupPreviewFixture,
  type PreviewFixture,
} from './ticket-import-helpers.js'

let fixture: PreviewFixture
let mediaCookie: string

async function terminatePerson(personId: string): Promise<void> {
  const response = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/terminate`,
    headers: cookieHeaders(fixture.adminCookie),
    payload: { mediaAction: 'retire' },
  })
  assertStatus(response, 200, 'terminate person')
}

beforeAll(async () => {
  fixture = await setupPreviewFixture()
  const requester = await createScopedUser(fixture.ctx, fixture.adminCookie, {
    email: 'preview-media@example.com',
    password: 'contraseña-preview-media-1',
    roleName: 'Solicitante importación medios',
    capabilities: ['tickets.create'],
    scopeEntries: [{ kind: 'location', id: fixture.base.buildingId }],
  })
  mediaCookie = requester.cookie
})

afterAll(async () => {
  await fixture.ctx.close()
})

function mediaPreview(
  sheet: Parameters<typeof previewSingleRow>[1],
  values: Record<string, string>,
  decisions: Parameters<typeof previewSingleRow>[3] = {},
) {
  return previewRowForCookie({
    fixture,
    cookie: mediaCookie,
    sheet,
    values,
    decisions,
  })
}

it('valida asignaciones y personas activas', async () => {
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Asignación',
    lastName: 'Válida',
    email: 'asignacion@example.com',
    employeeNumber: 'A-100',
  })
  const values = {
    Apellidos: 'Válida',
    Nombres: 'Asignación',
    'Tipo de medio': 'Tarjeta RFID',
    Motivo: 'Credencial extra',
  }
  const rows = await mediaPreview('assignment', values)
  const row = rowForKey(rows, 'assignment')
  expect(row.status).toBe('ready')
  expect(row.details.entries.map((entry) => entry.value).join(' | ')).toContain(
    'Tarjeta RFID',
  )

  const inactiveId = await createPerson(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    {
      firstName: 'Asignación',
      lastName: 'Inactiva',
      email: 'inactiva@example.com',
      employeeNumber: 'A-101',
    },
  )
  await terminatePerson(inactiveId)
  const inactive = await mediaPreview('assignment', {
    Apellidos: 'Inactiva',
    Nombres: 'Asignación',
    'Tipo de medio': 'Tarjeta RFID',
  })
  const inactiveRow = rowForKey(inactive, 'assignment')
  expect(inactiveRow.status).toBe('error')
  expect(
    inactiveRow.issues.some((item) => item.message.includes('activa')),
  ).toBe(true)

  const unknown = await mediaPreview('assignment', {
    Apellidos: 'Válida',
    Nombres: 'Asignación',
    'Tipo de medio': 'Tipo Inexistente',
  })
  expect(rowForKey(unknown, 'assignment').status).toBe('error')
})

it('valida reportes de falla con medio existente y alcance', async () => {
  await createMedia(fixture.ctx, fixture.adminCookie, fixture.base, {
    identifier: 'FALLA-1',
  })
  const values = {
    'Tipo de medio': 'Tarjeta RFID',
    Folio: 'FALLA-1',
    'Descripción del problema': 'No abre la puerta',
    Ubicación: 'Puerta principal',
    'Desde cuándo': 'Ayer',
    Urgencia: 'Alta',
  }
  const rows = await mediaPreview('failure_report', values)
  const row = rowForKey(rows, 'failure_report')
  expect(row.status).toBe('ready')
  expect(row.summary).toContain('FALLA-1')
  const entries = row.details.entries.map((entry) => entry.value).join(' | ')
  expect(entries).toContain('No abre la puerta')
  expect(entries).toContain('Puerta principal')
  expect(entries).toContain('Ayer')

  const missing = await mediaPreview('failure_report', {
    ...values,
    Folio: 'NO-EXISTE',
  })
  expect(rowForKey(missing, 'failure_report').status).toBe('error')

  const foreignType = await adminPost(
    fixture.ctx,
    fixture.adminCookie,
    '/api/media-types',
    { name: 'Tipo Ajeno', buildingIds: [fixture.secondBuildingId] },
  )
  await createMedia(fixture.ctx, fixture.adminCookie, fixture.base, {
    identifier: 'FALLA-AJENA',
    mediaTypeId: foreignType.id,
  })
  const outOfScope = await mediaPreview('failure_report', {
    ...values,
    'Tipo de medio': 'Tipo Ajeno',
    Folio: 'FALLA-AJENA',
  })
  const outRow = rowForKey(outOfScope, 'failure_report')
  expect(outRow.status).toBe('error')
  expect(
    outRow.issues.some((item) => item.message.includes('Tipo Ajeno')),
  ).toBe(true)
})

async function createReplacementValues(prefix: string) {
  const ownerId = await createPerson(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    {
      firstName: 'Dueño',
      lastName: 'Medio',
      email: `${prefix}.owner@example.com`,
      employeeNumber: `${prefix}-OWNER`,
    },
  )
  const oldMedia = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { identifier: `${prefix}-OLD` },
  )
  await assignMedia(fixture.ctx, fixture.adminCookie, oldMedia, ownerId)
  await createMedia(fixture.ctx, fixture.adminCookie, fixture.base, {
    identifier: `${prefix}-NEW`,
  })
  return {
    ownerId,
    oldMedia,
    values: {
      Apellidos: 'Medio',
      Nombres: 'Dueño',
      'Tipo de medio': 'Tarjeta RFID',
      'Folio medio anterior': `${prefix}-OLD`,
      'Folio medio de reemplazo': `${prefix}-NEW`,
      'Destino del medio anterior': 'Devolver',
    },
  }
}

it('valida reposición y reemplazo no disponible', async () => {
  const scenario = await createReplacementValues('REP1')
  const rows = await mediaPreview('replacement', scenario.values)
  const row = rowForKey(rows, 'replacement')
  expect(row.status).toBe('ready')
  expect(row.details.entries.map((entry) => entry.value).join(' | ')).toContain(
    'REP1-NEW',
  )

  const otherId = await createPerson(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    {
      firstName: 'Otro',
      lastName: 'Similar',
      email: 'other@example.com',
      employeeNumber: 'R-101',
    },
  )
  const usedMedia = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { identifier: 'REP-NEW-USED' },
  )
  await assignMedia(fixture.ctx, fixture.adminCookie, usedMedia, otherId)
  const unavailable = await mediaPreview('replacement', {
    ...scenario.values,
    'Folio medio de reemplazo': 'REP-NEW-USED',
  })
  expect(rowForKey(unavailable, 'replacement').status).toBe('error')
})

it('resuelve persona ambigua en reposición', async () => {
  const ownerId = await createPerson(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    {
      firstName: 'Repetido',
      lastName: 'Persona',
      email: 'rep1@example.com',
      employeeNumber: 'R-200',
    },
  )
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Repetido',
    lastName: 'Persona',
    email: 'rep2@example.com',
    employeeNumber: 'R-201',
  })
  const oldMedia = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { identifier: 'REP-OLD-2' },
  )
  await assignMedia(fixture.ctx, fixture.adminCookie, oldMedia, ownerId)
  await createMedia(fixture.ctx, fixture.adminCookie, fixture.base, {
    identifier: 'REP-NEW-2',
  })
  const values = {
    Apellidos: 'Persona',
    Nombres: 'Repetido',
    'Tipo de medio': 'Tarjeta RFID',
    'Folio medio anterior': 'REP-OLD-2',
    'Folio medio de reemplazo': 'REP-NEW-2',
    'Destino del medio anterior': 'Retirar',
  }
  const ambiguous = await mediaPreview('replacement', values)
  const ambiguousRow = rowForKey(ambiguous, 'replacement')
  expect(ambiguousRow.status).toBe('needs_resolution')
  expect(ambiguousRow.candidates.map((c) => c.id)).toContain(ownerId)

  const selected = await previewRowForCookie({
    fixture,
    cookie: mediaCookie,
    sheet: 'replacement',
    values,
    decisions: { [ambiguousRow.key]: { targetPersonId: ownerId } },
  })
  expect(rowForKey(selected, 'replacement').status).toBe('ready')
  const other = ambiguousRow.candidates.find((c) => c.id !== ownerId)
  if (!other) throw new Error('Missing other candidate')
  const wrong = await previewRowForCookie({
    fixture,
    cookie: mediaCookie,
    sheet: 'replacement',
    values,
    decisions: { [ambiguousRow.key]: { targetPersonId: other.id } },
  })
  expect(rowForKey(wrong, 'replacement').status).toBe('error')
})

it('marca filas duplicadas dentro del archivo', async () => {
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Duplicado',
    lastName: 'Archivo',
    email: 'dupfile@example.com',
    employeeNumber: 'D-100',
  })
  const workbook = await getTemplateWorkbook(fixture.ctx, mediaCookie)
  const values = {
    Apellidos: 'Archivo',
    Nombres: 'Duplicado',
    'Tipo de medio': 'Tarjeta RFID',
  }
  setTemplateRow(workbook, 'assignment', values, 5)
  setTemplateRow(workbook, 'assignment', values, 6)
  const preview = await previewWorkbook(fixture.ctx, mediaCookie, workbook)
  const second = preview.rows.find((row) => row.rowNumber === 6)
  expect(second?.status).toBe('warning')
  expect(
    second?.issues.some(
      (item) => item.code === 'duplicate_in_file' && item.message.includes('5'),
    ),
  ).toBe(true)
})
