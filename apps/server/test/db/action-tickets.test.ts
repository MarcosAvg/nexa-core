import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createScopedUser,
  setupAdmin,
} from './api-helpers.js'
import {
  assignMedia,
  createBaseStructure,
  createMedia,
  createPerson,
  personPayload,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let personId: string
let requester: Awaited<ReturnType<typeof createScopedUser>>
let viewer: Awaited<ReturnType<typeof createScopedUser>>
let attendee: Awaited<ReturnType<typeof createScopedUser>>
let personnelManager: Awaited<ReturnType<typeof createScopedUser>>
let mediaManager: Awaited<ReturnType<typeof createScopedUser>>

async function postPerson(
  cookie: string,
  overrides: Record<string, unknown> = {},
) {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(cookie),
    payload: personPayload(base, overrides),
  })
  return response
}

async function createTicketFromAction(
  cookie: string,
  type:
    | 'creation'
    | 'modification'
    | 'block'
    | 'termination'
    | 'failure_report'
    | 'replacement',
  target: {
    personId?: string
    mediaId?: string
    data?: Record<string, unknown>
  },
): Promise<{ id: string; status: string; type: string }> {
  const response = await actionRequest(cookie, type, target)
  assertStatus(response, 202, `create ${type} ticket`)
  return response.json<{
    ticket: { id: string; status: string; type: string }
  }>().ticket
}

async function actionRequest(
  cookie: string,
  type: string,
  target: {
    personId?: string
    mediaId?: string
    data?: Record<string, unknown>
  },
) {
  if (type === 'creation') {
    return ctx.app.inject({
      method: 'POST',
      url: '/api/personnel',
      headers: cookieHeaders(cookie),
      payload: target.data,
    })
  }
  if (type === 'modification') {
    return ctx.app.inject({
      method: 'PATCH',
      url: `/api/personnel/${target.personId}`,
      headers: cookieHeaders(cookie),
      payload: target.data,
    })
  }
  if (type === 'block') {
    return ctx.app.inject({
      method: 'POST',
      url: `/api/personnel/${target.personId}/block`,
      headers: cookieHeaders(cookie),
    })
  }
  if (type === 'termination') {
    return ctx.app.inject({
      method: 'POST',
      url: `/api/personnel/${target.personId}/terminate`,
      headers: cookieHeaders(cookie),
      payload: target.data,
    })
  }
  if (type === 'replacement') {
    return ctx.app.inject({
      method: 'POST',
      url: `/api/personnel/${target.personId}/replace-media`,
      headers: cookieHeaders(cookie),
      payload: target.data,
    })
  }
  return ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${target.mediaId}/failure-report`,
    headers: cookieHeaders(cookie),
    payload: target.data ?? {},
  })
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-action-tickets-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  personId = await createPerson(ctx, adminCookie, base)
  const scopeEntries = [{ kind: 'location' as const, id: base.buildingId }]
  requester = await createScopedUser(ctx, adminCookie, {
    email: 'action-requester@example.com',
    password: 'contraseña-action-1',
    roleName: 'Solicitante acciones',
    capabilities: [
      'tickets.create',
      'tickets.view',
      'personnel.view',
      'media.view',
    ],
    scopeEntries,
  })
  viewer = await createScopedUser(ctx, adminCookie, {
    email: 'action-viewer@example.com',
    password: 'contraseña-action-2',
    roleName: 'Consulta acciones',
    capabilities: ['tickets.view', 'personnel.view', 'media.view'],
    scopeEntries,
  })
  attendee = await createScopedUser(ctx, adminCookie, {
    email: 'action-attendee@example.com',
    password: 'contraseña-action-3',
    roleName: 'Atiende sin gestion',
    capabilities: [
      'tickets.attend',
      'tickets.view',
      'personnel.view',
      'media.view',
    ],
    scopeEntries,
  })
  personnelManager = await createScopedUser(ctx, adminCookie, {
    email: 'action-personnel-manager@example.com',
    password: 'contraseña-action-4',
    roleName: 'Atiende personal',
    capabilities: [
      'tickets.attend',
      'tickets.view',
      'personnel.manage',
      'personnel.view',
      'media.view',
    ],
    scopeEntries,
  })
  mediaManager = await createScopedUser(ctx, adminCookie, {
    email: 'action-media-manager@example.com',
    password: 'contraseña-action-5',
    roleName: 'Atiende medios',
    capabilities: [
      'tickets.attend',
      'tickets.view',
      'media.manage',
      'media.view',
      'personnel.view',
    ],
    scopeEntries,
  })
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('crea alta directa para gestor y tiquet de alta para solicitante', async () => {
  const direct = await postPerson(adminCookie, {
    firstName: 'Directa',
    lastName: 'Alta',
    email: 'directa.alta@example.com',
  })
  assertStatus(direct, 201, 'direct personnel')
  expect(direct.json<{ result: string }>().result).toBe('direct')
  expect(direct.json<{ id: string }>().id).toBeTruthy()

  const before = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?pageSize=100',
    headers: cookieHeaders(adminCookie),
  })
  const requested = await postPerson(requester.cookie, {
    firstName: 'Solicitada',
    lastName: 'Alta',
    email: 'solicitada.alta@example.com',
  })
  assertStatus(requested, 202, 'ticket personnel request')
  const body = requested.json<{
    result: string
    ticket: { id: string; type: string; status: string }
  }>()
  expect(body.result).toBe('ticket')
  expect(body.ticket.type).toBe('creation')
  expect(body.ticket.status).toBe('open')

  const after = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?pageSize=100',
    headers: cookieHeaders(adminCookie),
  })
  expect(after.json<{ total: number }>().total).toBe(
    before.json<{ total: number }>().total,
  )
})

it('convierte modificación, bloqueo, baja y reposición en tiquets para solicitante', async () => {
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Objetivo',
    lastName: 'Solicitudes',
    email: 'objetivo.solicitudes@example.com',
  })
  const modification = await actionRequest(requester.cookie, 'modification', {
    personId: person,
    data: { position: 'Supervisor' },
  })
  assertStatus(modification, 202, 'modification ticket')
  const modificationTicket = modification.json<{
    ticket: { type: string; requestData: Record<string, unknown> }
  }>().ticket
  expect(modificationTicket.type).toBe('modification')
  expect(modificationTicket.requestData.position).toBe('Supervisor')

  const personAfter = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${person}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(personAfter.json<{ position: string }>().position).toBe('Guardia')

  const block = await actionRequest(requester.cookie, 'block', {
    personId: person,
  })
  assertStatus(block, 202, 'block ticket')
  expect(block.json<{ ticket: { type: string } }>().ticket.type).toBe('block')

  const termination = await actionRequest(requester.cookie, 'termination', {
    personId: person,
    data: { mediaAction: 'return' },
  })
  assertStatus(termination, 202, 'termination ticket')
  const terminationTicket = termination.json<{
    ticket: { type: string; requestData: Record<string, unknown> }
  }>().ticket
  expect(terminationTicket.type).toBe('termination')
  expect(terminationTicket.requestData.mediaAction).toBe('return')

  const oldMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'REQ-OLD',
  })
  const newMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'REQ-NEW',
  })
  await assignMedia(ctx, adminCookie, oldMediaId, person)
  const replacement = await actionRequest(requester.cookie, 'replacement', {
    personId: person,
    data: {
      oldMediaId,
      replacementMediaId: newMediaId,
      oldMediaAction: 'return',
    },
  })
  assertStatus(replacement, 202, 'replacement ticket')
  const replacementTicket = replacement.json<{
    ticket: { type: string; requestData: Record<string, unknown> }
  }>().ticket
  expect(replacementTicket.type).toBe('replacement')
  expect(replacementTicket.requestData.oldMediaId).toBe(oldMediaId)

  const mediaAfter = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${newMediaId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(mediaAfter.json<{ status: string }>().status).toBe('available')
})

it('registra reporte de falla como tiquet y conserva el medio', async () => {
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'FAIL-ACTION',
  })
  const denied = await actionRequest(viewer.cookie, 'failure_report', {
    mediaId,
  })
  expect(denied.statusCode).toBe(403)

  const response = await actionRequest(requester.cookie, 'failure_report', {
    mediaId,
    data: { description: 'No abre' },
  })
  assertStatus(response, 202, 'failure report ticket')
  const ticket = response.json<{
    ticket: { type: string; targetMediaId: string }
  }>().ticket
  expect(ticket.type).toBe('failure_report')
  expect(ticket.targetMediaId).toBe(mediaId)

  const media = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(media.json<{ status: string }>().status).toBe('available')
})

it('exige capacidad de módulo para atender y resolver', async () => {
  const block = await createTicketFromAction(requester.cookie, 'block', {
    personId,
  })
  const noManage = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${block.id}/start`,
    headers: cookieHeaders(attendee.cookie),
  })
  expect(noManage.statusCode).toBe(403)

  const started = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${block.id}/start`,
    headers: cookieHeaders(personnelManager.cookie),
  })
  assertStatus(started, 200, 'start block')
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${block.id}/resolve`,
    headers: cookieHeaders(personnelManager.cookie),
    payload: { outcome: 'blocked' },
  })
  assertStatus(resolved, 200, 'resolve block')

  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'FAIL-CAP',
  })
  const failure = await createTicketFromAction(
    requester.cookie,
    'failure_report',
    {
      mediaId,
    },
  )
  const wrongModule = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${failure.id}/start`,
    headers: cookieHeaders(personnelManager.cookie),
  })
  expect(wrongModule.statusCode).toBe(403)

  const mediaStart = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${failure.id}/start`,
    headers: cookieHeaders(mediaManager.cookie),
  })
  assertStatus(mediaStart, 200, 'start failure')
  const mediaResolve = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${failure.id}/resolve`,
    headers: cookieHeaders(mediaManager.cookie),
    payload: { outcome: 'repaired' },
  })
  assertStatus(mediaResolve, 200, 'resolve failure')
})

it('limita comentarios a solicitante y personal que puede atender', async () => {
  const ticket = await createTicketFromAction(requester.cookie, 'block', {
    personId,
  })
  const forbidden = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/comments`,
    headers: cookieHeaders(viewer.cookie),
    payload: { body: 'Solo mirando' },
  })
  expect(forbidden.statusCode).toBe(403)

  const attendeeAllowed = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/comments`,
    headers: cookieHeaders(personnelManager.cookie),
    payload: { body: 'En revisión' },
  })
  assertStatus(attendeeAllowed, 201, 'attendee comment')
})

it('rechaza datos desconocidos en requestData del tiquet', async () => {
  const response = await actionRequest(requester.cookie, 'modification', {
    personId,
    data: { position: 'Válido', unknownField: true },
  })
  expect(response.statusCode).toBe(400)
})
