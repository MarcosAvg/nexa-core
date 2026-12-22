import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createScopedUser,
  createTicket,
  setupAdmin,
} from './api-helpers.js'
import {
  createBaseStructure,
  createPerson,
  TINY_PDF_BASE64,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

type Notice = {
  eventType: string
  resourceId: string | null
  ticketId: string | null
}

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let personId: string
let operatorCookie: string

async function notices(cookie: string): Promise<Notice[]> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/notifications',
    headers: cookieHeaders(cookie),
  })
  return response.json<{ items: Notice[] }>().items
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-ticket-workflow-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  personId = await createPerson(ctx, adminCookie, base)
  const operator = await createScopedUser(ctx, adminCookie, {
    email: 'ticket-operator@example.com',
    password: 'contraseña-ticket-1',
    roleName: 'Solicitante',
    capabilities: ['tickets.create', 'tickets.view', 'personnel.view'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  operatorCookie = operator.cookie
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('notifica la creación, exige capacidad de atención y resuelve cambios', async () => {
  const ticket = await createTicket(ctx, operatorCookie, {
    type: 'modification',
    targetPersonId: personId,
    description: 'Cambio de puesto',
  })
  const adminNotices = await notices(adminCookie)
  expect(
    adminNotices.some(
      (item) =>
        item.eventType === 'ticket.created' && item.resourceId === ticket.id,
    ),
  ).toBe(true)

  const forbidden = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/start`,
    headers: cookieHeaders(operatorCookie),
  })
  expect(forbidden.statusCode).toBe(403)

  const start = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/start`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(start, 200, 'start ticket')
  expect(start.json<{ status: string }>().status).toBe('in_progress')

  const operatorNotices = await notices(operatorCookie)
  expect(
    operatorNotices.some(
      (item) =>
        item.ticketId === ticket.id && item.eventType === 'ticket.in_progress',
    ),
  ).toBe(true)

  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: { outcome: 'updated', changes: { position: 'Supervisor' } },
  })
  assertStatus(resolved, 200, 'resolve')
  expect(resolved.json<{ status: string }>().status).toBe('resolved')

  const person = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(person.json<{ position: string }>().position).toBe('Supervisor')
})

it('registra comentarios, adjuntos, pausas y reanudaciones', async () => {
  const ticket = await createTicket(ctx, operatorCookie, {
    type: 'block',
    targetPersonId: personId,
    description: 'Bloqueo temporal',
  })
  const start = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/start`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(start, 200, 'start')
  const comment = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/comments`,
    headers: cookieHeaders(adminCookie),
    payload: { body: 'Revisando el bloqueo' },
  })
  assertStatus(comment, 201, 'comment')
  const attachment = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/attachments`,
    headers: cookieHeaders(operatorCookie),
    payload: {
      fileName: 'evidencia.pdf',
      mimeType: 'application/pdf',
      contentBase64: TINY_PDF_BASE64,
    },
  })
  assertStatus(attachment, 201, 'attachment')
  const attachmentId = attachment.json<{ id: string }>().id
  const file = await ctx.app.inject({
    method: 'GET',
    url: `/api/ticket-attachments/${attachmentId}/file`,
    headers: cookieHeaders(adminCookie),
  })
  expect(file.statusCode).toBe(200)
  expect(file.headers['content-type']).toContain('application/pdf')

  const pause = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/pause`,
    headers: cookieHeaders(adminCookie),
    payload: { reason: 'Esperando confirmación' },
  })
  assertStatus(pause, 200, 'pause')
  const resumed = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/resume`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(resumed, 200, 'resume')
  const detail = resumed.json<{
    status: string
    comments: unknown[]
    attachments: unknown[]
  }>()
  expect(detail.status).toBe('in_progress')
  expect(detail.comments).toHaveLength(1)
  expect(detail.attachments).toHaveLength(1)
})

it('rechaza transiciones inválidas y permite cancelar al solicitante', async () => {
  const ticket = await createTicket(ctx, operatorCookie, {
    type: 'block',
    targetPersonId: personId,
  })
  const earlyResolve = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: { outcome: 'blocked' },
  })
  expect(earlyResolve.statusCode).toBe(409)

  const missingReason = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/reject`,
    headers: cookieHeaders(adminCookie),
    payload: {},
  })
  expect(missingReason.statusCode).toBe(400)

  const rejected = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/reject`,
    headers: cookieHeaders(adminCookie),
    payload: { reason: 'No procede' },
  })
  assertStatus(rejected, 200, 'reject')
  expect(rejected.json<{ status: string }>().status).toBe('rejected')

  const cancelable = await createTicket(ctx, operatorCookie, {
    type: 'block',
    targetPersonId: personId,
  })
  const cancel = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${cancelable.id}/cancel`,
    headers: cookieHeaders(operatorCookie),
  })
  assertStatus(cancel, 200, 'cancel')
  expect(cancel.json<{ status: string }>().status).toBe('cancelled')

  const afterCancel = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${cancelable.id}/start`,
    headers: cookieHeaders(adminCookie),
  })
  expect(afterCancel.statusCode).toBe(409)
})
