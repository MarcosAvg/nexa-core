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
  createMedia,
  createPerson,
  assignMedia,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let personId: string
let requesterCookie: string

async function mediaStatus(mediaId: string): Promise<string> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, 'media status')
  return response.json<{ status: string }>().status
}

async function createAssignedPair(prefix: string) {
  const oldMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: `${prefix}-OLD`,
  })
  const replacementMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: `${prefix}-NEW`,
  })
  const assignmentId = await assignMedia(ctx, adminCookie, oldMediaId, personId)
  return { oldMediaId, replacementMediaId, assignmentId }
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-replacement-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  personId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Elena',
    lastName: 'Reposición',
  })
  const requester = await createScopedUser(ctx, adminCookie, {
    email: 'replacement-requester@example.com',
    password: 'contraseña-replacement-1',
    roleName: 'Solicitante reposición',
    capabilities: ['tickets.create', 'tickets.view'],
    scopeEntries: [
      { kind: 'location', id: base.buildingId },
      { kind: 'organizational', id: base.orgUnitId },
    ],
  })
  requesterCookie = requester.cookie
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('reemplaza directamente un medio devolviendo el anterior a disponible', async () => {
  const { oldMediaId, replacementMediaId } =
    await createAssignedPair('DIRECT-RETURN')
  const response = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/replace-media`,
    headers: cookieHeaders(adminCookie),
    payload: {
      oldMediaId,
      replacementMediaId,
      oldMediaAction: 'return',
    },
  })
  assertStatus(response, 201, 'direct replacement')
  const result = response.json<{
    oldAssignmentId: string
    newAssignmentId: string
  }>()
  expect(result.oldAssignmentId).toBeTruthy()
  expect(result.newAssignmentId).toBeTruthy()
  expect(await mediaStatus(oldMediaId)).toBe('available')
  expect(await mediaStatus(replacementMediaId)).toBe('assigned')

  const history = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${oldMediaId}/assignments`,
    headers: cookieHeaders(adminCookie),
  })
  const assignment = history
    .json<{ items: Array<{ id: string; endedAt: string | null }> }>()
    .items.find((item) => item.id === result.oldAssignmentId)
  expect(assignment?.endedAt).not.toBeNull()
})

it('valida permisos y reglas del cambio directo', async () => {
  const { oldMediaId, replacementMediaId } =
    await createAssignedPair('DIRECT-RULES')
  const requested = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/replace-media`,
    headers: cookieHeaders(requesterCookie),
    payload: {
      oldMediaId,
      replacementMediaId,
      oldMediaAction: 'retire',
    },
  })
  expect(requested.statusCode).toBe(202)
  expect(requested.json<{ result: string }>().result).toBe('ticket')

  const otherTypeId = (
    await ctx.app.inject({
      method: 'POST',
      url: '/api/media-types',
      headers: cookieHeaders(adminCookie),
      payload: { name: 'Tipo distinto', buildingIds: [base.buildingId] },
    })
  ).json<{ id: string }>().id
  const otherTypeMedia = await createMedia(ctx, adminCookie, base, {
    identifier: 'DIRECT-OTHER-TYPE',
    mediaTypeId: otherTypeId,
  })
  const wrongType = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/replace-media`,
    headers: cookieHeaders(adminCookie),
    payload: {
      oldMediaId,
      replacementMediaId: otherTypeMedia,
      oldMediaAction: 'retire',
    },
  })
  expect(wrongType.statusCode).toBe(422)
})

it('crea y resuelve un tiquet de reposición con destino persona', async () => {
  const { oldMediaId, replacementMediaId } =
    await createAssignedPair('TICKET-RETIRE')
  const ticket = await createTicket(ctx, requesterCookie, {
    type: 'replacement',
    targetPersonId: personId,
    requestData: {
      oldMediaId,
      replacementMediaId,
      oldMediaAction: 'retire',
    },
  })
  const start = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/start`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(start, 200, 'start replacement ticket')
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: {
      outcome: 'replaced',
      oldMediaId,
      oldMediaAction: 'retire',
      replacementMediaId,
    },
  })
  assertStatus(resolved, 200, 'resolve replacement ticket')
  expect(await mediaStatus(oldMediaId)).toBe('retired')
  expect(await mediaStatus(replacementMediaId)).toBe('assigned')
})

it('no permite crear tiquets por la ruta manual', async () => {
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'TICKET-MEDIA-TARGET',
  })
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/tickets',
    headers: cookieHeaders(requesterCookie),
    payload: { type: 'replacement', targetMediaId: mediaId },
  })
  expect(response.statusCode).toBe(404)
})
