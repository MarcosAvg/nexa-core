import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, createScopedUser } from './api-helpers.js'
import { createPerson, personPayload } from './api-domain-helpers.js'
import {
  adminPost,
  creationValues,
  getTemplateWorkbook,
  postPreview,
  previewRowForCookie,
  previewSingleRow,
  previewWorkbook,
  rowForKey,
  setTemplateRow,
  setupPreviewFixture,
  type PreviewFixture,
} from './ticket-import-helpers.js'

let fixture: PreviewFixture

async function ticketCount(): Promise<number> {
  const result = await fixture.ctx.db.execute(
    sql`select count(*)::int as count from public.tickets`,
  )
  return (result.rows[0] as { count: number }).count
}

beforeAll(async () => {
  fixture = await setupPreviewFixture()
})

afterAll(async () => {
  await fixture.ctx.close()
})

it('valida un alta completa sin crear tiquets', async () => {
  const before = await ticketCount()
  const rows = await previewSingleRow(fixture, 'creation', creationValues())
  const row = rowForKey(rows, 'creation')
  expect(row.status).toBe('ready')
  const values = row.details.entries.map((entry) => entry.value).join(' | ')
  expect(values).toContain('Edificio Central')
  expect(values).toContain('Piso 1')
  expect(values).toContain('Lunes a viernes')
  expect(values).toContain('Estacionamiento')
  expect(await ticketCount()).toBe(before)
})

it('marca campos obligatorios faltantes', async () => {
  const rows = await previewSingleRow(
    fixture,
    'creation',
    creationValues({ Apellidos: '' }),
  )
  const row = rowForKey(rows, 'creation')
  expect(row.status).toBe('error')
  expect(
    row.issues.some(
      (issue) =>
        issue.code === 'missing_required' &&
        issue.message.includes('Apellidos'),
    ),
  ).toBe(true)
})

it('avisa persona duplicada en un alta', async () => {
  const existingId = await createPerson(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    {
      firstName: 'Carlos',
      lastName: 'Ruiz',
      email: 'carlos.import@example.com',
      employeeNumber: 'E-200',
    },
  )
  const duplicatePerson = await previewSingleRow(
    fixture,
    'creation',
    creationValues({
      Apellidos: 'Ruiz',
      Nombres: 'Carlos',
      Correo: 'carlos.import@example.com',
      'No. empleado': 'E-200',
    }),
  )
  const row = rowForKey(duplicatePerson, 'creation')
  expect(row.status).toBe('warning')
  expect(row.issues.some((item) => item.code === 'duplicate_person')).toBe(true)
  expect(row.candidates.map((candidate) => candidate.id)).toContain(existingId)
})

it('avisa tiquet activo duplicado en un alta', async () => {
  const ticketPayload = personPayload(fixture.base, {
    firstName: 'Sofía',
    lastName: 'Luna',
    email: 'sofia.ticket@example.com',
    employeeNumber: 'E-300',
  })
  const ticket = await fixture.ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(fixture.requesterCookie),
    payload: ticketPayload,
  })
  assertStatus(ticket, 202, 'create active creation ticket')
  const ticketId = ticket.json<{ ticket: { id: string } }>().ticket.id
  const duplicateTicket = await previewSingleRow(
    fixture,
    'creation',
    creationValues({
      Apellidos: 'Luna',
      Nombres: 'Sofía',
      Correo: 'sofia.ticket@example.com',
      'No. empleado': 'E-300',
    }),
  )
  const ticketRow = rowForKey(duplicateTicket, 'creation')
  expect(ticketRow.status).toBe('warning')
  expect(
    ticketRow.issues.some((item) => item.code === 'duplicate_active_ticket'),
  ).toBe(true)
  expect(ticketRow.duplicateTickets.map((item) => item.id)).toContain(ticketId)
})

it('calcula accesos de modificación conservando tipos no tocados', async () => {
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Elena',
    lastName: 'Modificación',
    email: 'elena.mod@example.com',
    employeeNumber: 'E-400',
    access: {
      floorAccess: [
        {
          mediaTypeId: fixture.base.mediaTypeId,
          floorIds: [fixture.base.floorId],
        },
        {
          mediaTypeId: fixture.secondMediaTypeId,
          floorIds: [fixture.secondFloorId],
        },
      ],
      specialAccess: [
        {
          mediaTypeId: fixture.base.mediaTypeId,
          specialAccessIds: [fixture.base.specialAccessId],
        },
      ],
    },
  })
  const rows = await previewSingleRow(fixture, 'modification', {
    Apellidos: 'Modificación',
    Nombres: 'Elena',
    'Nuevo puesto o función': 'Supervisor',
    'Acción Tarjeta RFID': 'Quitar',
    'Pisos Tarjeta RFID · Edificio Central': 'Piso 1',
  })
  const row = rowForKey(rows, 'modification')
  expect(row.status).toBe('ready')
  expect(row.details.changes?.[0]).toMatchObject({
    current: 'Guardia',
    next: 'Supervisor',
  })
  expect(row.details.accessChanges).toEqual([
    {
      label: 'Tarjeta RFID · Edificio Central',
      added: [],
      removed: ['Piso 1'],
    },
  ])
  const values = row.details.entries.map((entry) => entry.value).join(' | ')
  expect(values).toContain('Tarjeta KONE')
  expect(values).toContain('Piso 2')

  const invalid = await previewSingleRow(fixture, 'modification', {
    Apellidos: 'Modificación',
    Nombres: 'Elena',
    'Acción Tarjeta RFID': 'Quitar',
    'Pisos Tarjeta RFID · Edificio Central': 'Piso Inexistente',
  })
  const invalidRow = rowForKey(invalid, 'modification')
  expect(invalidRow.status).toBe('error')
  expect(
    invalidRow.issues.some((item) => item.message.includes('Piso Inexistente')),
  ).toBe(true)
})

it('rechaza modificación sin cambios', async () => {
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Nora',
    lastName: 'SinCambios',
    email: 'nora@example.com',
    employeeNumber: 'E-500',
  })
  const rows = await previewSingleRow(fixture, 'modification', {
    Apellidos: 'SinCambios',
    Nombres: 'Nora',
  })
  const row = rowForKey(rows, 'modification')
  expect(row.status).toBe('error')
  expect(row.issues.some((item) => item.code === 'no_changes')).toBe(true)
})

it('rechaza cuentas sin tickets.create en preview', async () => {
  const viewer = await createScopedUser(fixture.ctx, fixture.adminCookie, {
    email: 'preview-viewer@example.com',
    password: 'contraseña-preview-2',
    roleName: 'Vista tiquets preview',
    capabilities: ['tickets.view'],
  })
  const workbook = await getTemplateWorkbook(fixture.ctx, fixture.adminCookie)
  const response = await postPreview(fixture.ctx, viewer.cookie, workbook)
  expect(response.statusCode).toBe(403)
})

it('rechaza cambio de edificio sin piso base compatible', async () => {
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Cambio',
    lastName: 'Edificio',
    email: 'cambio.edificio@example.com',
    employeeNumber: 'E-950',
  })
  const workbook = await getTemplateWorkbook(fixture.ctx, fixture.adminCookie)
  setTemplateRow(workbook, 'modification', {
    Apellidos: 'Edificio',
    Nombres: 'Cambio',
    'Nuevo edificio': 'Edificio Norte',
  })
  const preview = await previewWorkbook(
    fixture.ctx,
    fixture.adminCookie,
    workbook,
  )
  const rows = preview.rows
  const row = rowForKey(rows, 'modification')
  expect(row.status).toBe('error')
  expect(row.issues.some((item) => item.code === 'invalid_location')).toBe(true)
})

it('captura pisos del mismo tipo en dos edificios desde columnas por edificio', async () => {
  await adminPost(fixture.ctx, fixture.adminCookie, '/api/media-types', {
    name: 'Multiedificio',
    buildingIds: [fixture.base.buildingId, fixture.secondBuildingId],
    floorIds: [fixture.base.floorId, fixture.secondBuildingFloorId],
  })
  const rows = await previewRowForCookie({
    fixture,
    cookie: fixture.adminCookie,
    sheet: 'creation',
    values: creationValues({
      Correo: 'multiedificio@example.com',
      'Pisos Multiedificio · Edificio Central': 'Piso 1',
      'Pisos Multiedificio · Edificio Norte': 'Piso A',
    }),
  })
  const row = rowForKey(rows, 'creation')
  expect(row.status).toBe('ready')
  const values = row.details.entries
    .map((entry) => `${entry.label}: ${entry.value}`)
    .join(' | ')
  expect(values).toContain('Pisos Multiedificio · Edificio Central: Piso 1')
  expect(values).toContain('Pisos Multiedificio · Edificio Norte: Piso A')
})
