import ExcelJS from 'exceljs'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, createScopedUser } from './api-helpers.js'
import { createPerson } from './api-domain-helpers.js'
import type { ImportCommitResult } from '../../src/tickets/import/dto.js'
import {
  creationValues,
  getTemplateWorkbook,
  previewWorkbook,
  setTemplateRow,
  setupPreviewFixture,
  workbookBase64,
  type PreviewFixture,
} from './ticket-import-helpers.js'

let fixture: PreviewFixture

async function countRows(table: 'personnel' | 'tickets'): Promise<number> {
  const result = await fixture.ctx.db.execute(
    sql.raw(`select count(*)::int as count from public.${table}`),
  )
  return (result.rows[0] as { count: number }).count
}

async function postCommit(
  cookie: string,
  workbook: ExcelJS.Workbook,
  selected: string[],
  decisions: Record<string, { targetPersonId?: string }> = {},
) {
  const fileBase64 = await workbookBase64(workbook)
  return fixture.ctx.app.inject({
    method: 'POST',
    url: '/api/tickets/import/commit',
    headers: cookieHeaders(cookie),
    payload: { fileName: 'plantilla.xlsx', fileBase64, selected, decisions },
  })
}

async function workbookWith(
  cookie: string,
  sheet: Parameters<typeof setTemplateRow>[1],
  rows: Array<Record<string, string>>,
): Promise<ExcelJS.Workbook> {
  const workbook = await getTemplateWorkbook(fixture.ctx, cookie)
  rows.forEach((values, index) => {
    setTemplateRow(workbook, sheet, values, 5 + index)
  })
  return workbook
}

async function previewWith(
  cookie: string,
  workbook: ExcelJS.Workbook,
  decisions = {},
) {
  return previewWorkbook(fixture.ctx, cookie, workbook, decisions)
}

beforeAll(async () => {
  fixture = await setupPreviewFixture()
})

afterAll(async () => {
  await fixture.ctx.close()
})

it('crea el tiquet de alta sin crear la persona', async () => {
  const personnelBefore = await countRows('personnel')
  const workbook = await workbookWith(fixture.requesterCookie, 'creation', [
    creationValues(),
  ])
  const preview = await previewWith(fixture.requesterCookie, workbook)
  const row = preview.rows[0]
  if (!row) throw new Error('Missing preview row')
  const response = await postCommit(fixture.requesterCookie, workbook, [
    row.key,
  ])
  assertStatus(response, 200, 'commit creation')
  const result = response.json<ImportCommitResult>()
  expect(result.created).toBe(1)
  expect(result.failed).toBe(0)
  const ticketId = result.rows[0]?.ticketId
  expect(ticketId).toBeTruthy()
  const stored = await fixture.ctx.db.execute(
    sql`select type, status, requester_id, request_data from public.tickets where id = ${ticketId}`,
  )
  const ticket = stored.rows[0] as {
    type: string
    status: string
    requester_id: string
    request_data: { firstName?: string; access?: unknown }
  }
  expect(ticket.type).toBe('creation')
  expect(ticket.status).toBe('open')
  expect(ticket.requester_id).toBe(fixture.requesterId)
  expect(ticket.request_data.firstName).toBe('Ana')
  expect(ticket.request_data.access).toBeTruthy()
  expect(await countRows('personnel')).toBe(personnelBefore)
})

it('admin con gestión también crea tiquet y no persona', async () => {
  const personnelBefore = await countRows('personnel')
  const values = creationValues({
    Apellidos: 'Admin',
    Nombres: 'Alta',
    Correo: 'admin.import@example.com',
    'No. empleado': 'ADM-100',
  })
  const workbook = await workbookWith(fixture.adminCookie, 'creation', [values])
  const preview = await previewWith(fixture.adminCookie, workbook)
  const row = preview.rows[0]
  if (!row) throw new Error('Missing preview row')
  expect(row.status).toBe('ready')
  const response = await postCommit(fixture.adminCookie, workbook, [row.key])
  assertStatus(response, 200, 'admin commit')
  expect(response.json<ImportCommitResult>().created).toBe(1)
  expect(await countRows('personnel')).toBe(personnelBefore)
})

it('devuelve resultados por fila cuando una fila es inválida', async () => {
  const workbook = await workbookWith(fixture.requesterCookie, 'creation', [
    creationValues({
      Apellidos: 'Parcial',
      Nombres: 'Válida',
      Correo: 'parcial.valida@example.com',
      'No. empleado': 'PAR-1',
    }),
    creationValues({
      Apellidos: '',
      Nombres: 'Inválida',
      Correo: 'parcial.invalida@example.com',
      'No. empleado': 'PAR-2',
    }),
  ])
  const preview = await previewWith(fixture.requesterCookie, workbook)
  const keys = preview.rows.map((row) => row.key)
  const response = await postCommit(fixture.requesterCookie, workbook, keys)
  assertStatus(response, 200, 'partial commit')
  const result = response.json<ImportCommitResult>()
  expect(result.created).toBe(1)
  expect(result.failed).toBe(1)
  const failed = result.rows.find((row) => row.status === 'failed')
  expect(failed?.message).toContain('Apellidos')
  const created = result.rows.find((row) => row.status === 'created')
  expect(created?.ticketId).toBeTruthy()
})

it('falla key inexistente y resuelve persona ambigua con decisión', async () => {
  const firstId = await createPerson(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    {
      firstName: 'Ambiguo',
      lastName: 'Persona',
      position: 'Guardia',
      email: 'amb1@example.com',
      employeeNumber: 'AMB-1',
    },
  )
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Ambiguo',
    lastName: 'Persona',
    position: 'Operador',
    email: 'amb2@example.com',
    employeeNumber: 'AMB-2',
  })
  const workbook = await workbookWith(fixture.requesterCookie, 'modification', [
    {
      Apellidos: 'Persona',
      Nombres: 'Ambiguo',
      'Nuevo puesto o función': 'Jefe',
    },
  ])
  const preview = await previewWith(fixture.requesterCookie, workbook)
  const row = preview.rows[0]
  if (!row) throw new Error('Missing preview row')
  expect(row.status).toBe('needs_resolution')

  const missing = await postCommit(fixture.requesterCookie, workbook, [
    'modification:999',
  ])
  assertStatus(missing, 200, 'missing key')
  expect(missing.json<ImportCommitResult>().rows[0]?.status).toBe('failed')

  const pending = await postCommit(fixture.requesterCookie, workbook, [row.key])
  expect(pending.json<ImportCommitResult>().failed).toBe(1)
  const decisions = { [row.key]: { targetPersonId: firstId } }
  const done = await postCommit(
    fixture.requesterCookie,
    workbook,
    [row.key],
    decisions,
  )
  assertStatus(done, 200, 'resolved commit')
  const result = done.json<ImportCommitResult>()
  expect(result.created).toBe(1)
  const ticketId = result.rows[0]?.ticketId
  const stored = await fixture.ctx.db.execute(
    sql`select target_person_id from public.tickets where id = ${ticketId}`,
  )
  expect(
    (stored.rows[0] as { target_person_id: string }).target_person_id,
  ).toBe(firstId)
})

it('rechaza sin tickets.create y filas fuera de alcance', async () => {
  const viewer = await createScopedUser(fixture.ctx, fixture.adminCookie, {
    email: 'commit-viewer@example.com',
    password: 'contraseña-commit-1',
    roleName: 'Vista commit importación',
    capabilities: ['tickets.view'],
  })
  const workbook = await workbookWith(fixture.requesterCookie, 'creation', [
    creationValues({
      Apellidos: 'Ajeno',
      Nombres: 'Fuera',
      Correo: 'ajeno.commit@example.com',
      Edificio: 'Edificio Norte',
      'Piso base': 'Piso A',
    }),
  ])
  const forbidden = await postCommit(viewer.cookie, workbook, ['creation:5'])
  expect(forbidden.statusCode).toBe(403)

  const preview = await previewWith(fixture.requesterCookie, workbook)
  const row = preview.rows[0]
  if (!row) throw new Error('Missing preview row')
  expect(row.status).toBe('error')
  const before = await countRows('tickets')
  const response = await postCommit(fixture.requesterCookie, workbook, [
    row.key,
  ])
  assertStatus(response, 200, 'out of scope commit')
  const result = response.json<ImportCommitResult>()
  expect(result.failed).toBe(1)
  expect(result.created).toBe(0)
  expect(await countRows('tickets')).toBe(before)
})

it('repetir commit crea otro tiquet y reporta duplicados activos', async () => {
  const workbook = await workbookWith(fixture.requesterCookie, 'creation', [
    creationValues({
      Apellidos: 'Doble',
      Nombres: 'Commit',
      Correo: 'doble.commit@example.com',
      'No. empleado': 'DUP-1',
    }),
  ])
  const preview = await previewWith(fixture.requesterCookie, workbook)
  const row = preview.rows[0]
  if (!row) throw new Error('Missing preview row')
  const first = await postCommit(fixture.requesterCookie, workbook, [row.key])
  const firstId = first.json<ImportCommitResult>().rows[0]?.ticketId
  if (!firstId) throw new Error('Missing first ticket')
  const second = await postCommit(fixture.requesterCookie, workbook, [row.key])
  assertStatus(second, 200, 'second commit')
  const secondRow = second.json<ImportCommitResult>().rows[0]
  expect(secondRow?.ticketId).toBeTruthy()
  expect(secondRow?.duplicates?.map((item) => item.id)).toContain(firstId)
})
