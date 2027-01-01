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
  assignMedia,
  createBaseStructure,
  createMedia,
  createPerson,
  personPayload,
  uploadResponsiva,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let personId: string
let operatorCookie: string

async function startTicket(ticketId: string): Promise<void> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/start`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, 'start ticket')
}

async function resolveTicket(
  ticketId: string,
  payload: Record<string, unknown>,
) {
  return ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload,
  })
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-ticket-resolution-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  personId = await createPerson(ctx, adminCookie, base)
  const operator = await createScopedUser(ctx, adminCookie, {
    email: 'resolver-operator@example.com',
    password: 'contraseña-resolver-1',
    roleName: 'Solicitante resolución',
    capabilities: ['tickets.create', 'tickets.view', 'personnel.view'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  operatorCookie = operator.cookie
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('resuelve un alta creando el registro de personal solicitado', async () => {
  const ticket = await createTicket(ctx, operatorCookie, {
    type: 'creation',
    description: 'Alta de nuevo ingreso',
    requestData: personPayload(base, {
      firstName: 'Nuevo',
      lastName: 'Ingreso',
    }),
  })
  await startTicket(ticket.id)
  const resolved = await resolveTicket(ticket.id, { outcome: 'created' })
  assertStatus(resolved, 200, 'resolve creation')
  expect(resolved.json<{ status: string }>().status).toBe('resolved')

  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?pageSize=100',
    headers: cookieHeaders(adminCookie),
  })
  const people = list.json<{
    items: Array<{ firstName: string; lastName: string }>
  }>().items
  expect(
    people.some(
      (person) => person.firstName === 'Nuevo' && person.lastName === 'Ingreso',
    ),
  ).toBe(true)
})

it('resuelve una falla con reposición dentro del mismo tiquet', async () => {
  const oldMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'FAIL-OLD',
  })
  const oldAssignment = await assignMedia(
    ctx,
    adminCookie,
    oldMediaId,
    personId,
  )
  await uploadResponsiva(ctx, adminCookie, oldAssignment)
  const newMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'FAIL-NEW',
  })

  const ticket = await createTicket(ctx, operatorCookie, {
    type: 'failure_report',
    targetMediaId: oldMediaId,
  })
  await startTicket(ticket.id)
  const resolved = await resolveTicket(ticket.id, {
    outcome: 'replaced',
    replacementMediaId: newMediaId,
  })
  assertStatus(resolved, 200, 'resolve replacement')
  expect(resolved.json<{ status: string }>().status).toBe('resolved')

  const oldMedia = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${oldMediaId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(oldMedia.json<{ status: string }>().status).toBe('retired')

  const newMedia = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${newMediaId}`,
    headers: cookieHeaders(adminCookie),
  })
  const replacement = newMedia.json<{
    status: string
    typeBuildingIds: string[]
  }>()
  expect(replacement.status).toBe('assigned')
  expect(replacement.typeBuildingIds).toContain(base.buildingId)

  const derived = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets?type=replacement',
    headers: cookieHeaders(adminCookie),
  })
  expect(derived.json<{ total: number }>().total).toBe(0)
})

it('resuelve una baja devolviendo los medios de la persona', async () => {
  const targetId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Baja',
    lastName: 'Tiquet',
  })
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'TERM-MED',
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, targetId)
  await uploadResponsiva(ctx, adminCookie, assignmentId)

  const ticket = await createTicket(ctx, operatorCookie, {
    type: 'termination',
    targetPersonId: targetId,
  })
  await startTicket(ticket.id)
  const missing = await resolveTicket(ticket.id, { outcome: 'terminated' })
  expect(missing.statusCode).toBe(422)
  const resolved = await resolveTicket(ticket.id, {
    outcome: 'terminated',
    mediaAction: 'return',
  })
  assertStatus(resolved, 200, 'resolve termination')

  const person = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${targetId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(
    person.json<{ administrativeStatus: string }>().administrativeStatus,
  ).toBe('terminated')
  const media = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(media.json<{ status: string }>().status).toBe('available')
})
