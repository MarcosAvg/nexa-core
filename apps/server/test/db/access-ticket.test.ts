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
  createBaseStructure,
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let personId: string
let requesterCookie: string
let managerCookie: string

const accessPayload = () => ({
  floorAccess: [{ mediaTypeId: base.mediaTypeId, floorIds: [base.floorId] }],
  specialAccess: [
    { mediaTypeId: base.mediaTypeId, specialAccessIds: [base.specialAccessId] },
  ],
})

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-access-ticket-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  personId = await createPerson(ctx, adminCookie, base)
  const scopeEntries = [{ kind: 'location' as const, id: base.buildingId }]
  const requester = await createScopedUser(ctx, adminCookie, {
    email: 'access-requester@example.com',
    password: 'contraseña-access-1',
    roleName: 'Solicitante accesos',
    capabilities: [
      'tickets.create',
      'tickets.view',
      'personnel.view',
      'structure.view',
    ],
    scopeEntries,
  })
  requesterCookie = requester.cookie
  const manager = await createScopedUser(ctx, adminCookie, {
    email: 'access-manager@example.com',
    password: 'contraseña-access-2',
    roleName: 'Gestor accesos',
    capabilities: [
      'tickets.attend',
      'tickets.view',
      'personnel.manage',
      'personnel.view',
      'structure.view',
    ],
    scopeEntries,
  })
  managerCookie = manager.cookie
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('convierte la edición de accesos del solicitante en tiquet de modificación', async () => {
  const response = await ctx.app.inject({
    method: 'PUT',
    url: `/api/personnel/${personId}/access`,
    headers: cookieHeaders(requesterCookie),
    payload: accessPayload(),
  })
  assertStatus(response, 202, 'access request')
  const body = response.json<{
    result: string
    ticket: { id: string; type: string; requestData: Record<string, unknown> }
  }>()
  expect(body.result).toBe('ticket')
  expect(body.ticket.type).toBe('modification')
  expect(body.ticket.requestData.access).toEqual(accessPayload())

  const person = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(person.json<{ floorAccess: unknown[] }>().floorAccess).toHaveLength(0)
})

it('resuelve el tiquet de accesos aplicando el perfil autorizado', async () => {
  const created = await ctx.app.inject({
    method: 'PUT',
    url: `/api/personnel/${personId}/access`,
    headers: cookieHeaders(requesterCookie),
    payload: accessPayload(),
  })
  assertStatus(created, 202, 'create access ticket')
  const ticketId = created.json<{ ticket: { id: string } }>().ticket.id
  const start = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/start`,
    headers: cookieHeaders(managerCookie),
  })
  assertStatus(start, 200, 'start access ticket')
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(managerCookie),
    payload: { outcome: 'updated', access: accessPayload() },
  })
  assertStatus(resolved, 200, 'resolve access ticket')
  const person = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(managerCookie),
  })
  const body = person.json<{
    floorAccess: Array<{ floorId: string; mediaTypeId: string }>
    specialAccesses: Array<{ specialAccessId: string }>
  }>()
  expect(body.floorAccess).toHaveLength(1)
  expect(body.floorAccess[0]?.floorId).toBe(base.floorId)
  expect(body.specialAccesses[0]?.specialAccessId).toBe(base.specialAccessId)
})

it('mantiene el cambio directo para quien tiene personnel.manage', async () => {
  const response = await ctx.app.inject({
    method: 'PUT',
    url: `/api/personnel/${personId}/access`,
    headers: cookieHeaders(adminCookie),
    payload: { floorAccess: [], specialAccess: [] },
  })
  assertStatus(response, 200, 'direct access update')
  expect(response.json<{ result: string }>().result).toBe('direct')
})
