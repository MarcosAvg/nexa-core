import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  assignMedia,
  createBaseStructure,
  createPerson,
  setPersonAccess,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let adminCookie: string
let base: BaseStructure

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
})

async function post(url: string, payload: Record<string, unknown>) {
  return ctx.app.inject({
    method: 'POST',
    url,
    headers: cookieHeaders(adminCookie),
    payload,
  })
}

async function createType(name: string, flags: Record<string, unknown>) {
  const response = await post('/api/media-types', {
    name,
    buildingIds: [base.buildingId],
    ...flags,
  })
  assertStatus(response, 201, 'create media type')
  return response.json<{ id: string }>().id
}

async function assignedMedia(mediaTypeId: string, identifier: string) {
  const created = await post('/api/access-media', {
    mediaTypeId,
    identifier,
  })
  assertStatus(created, 201, 'create media')
  const mediaId = created.json<{ id: string }>().id
  const personId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Programa',
  })
  await setPersonAccess(ctx, adminCookie, personId, {
    floorAccess: [{ mediaTypeId, floorIds: [base.floorId] }],
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, personId)
  return { mediaId, personId, assignmentId }
}

it('aplica folio y programación según el tipo de medio', async () => {
  const typeId = await createType('Tipo con programación', {
    requiresProgramming: true,
    requiresResponsiva: false,
    requiresIdentifier: true,
  })
  const missingIdentifier = await post('/api/access-media', {
    mediaTypeId: typeId,
    identifier: null,
  })
  expect(missingIdentifier.statusCode).toBe(422)
  expect(missingIdentifier.json()).toMatchObject({
    error: { code: 'identifier_required' },
  })

  const { mediaId, personId, assignmentId } = await assignedMedia(
    typeId,
    'PROG-1',
  )
  const beforeProgram = await post(
    `/api/assignments/${assignmentId}/deliver`,
    {},
  )
  expect(beforeProgram.statusCode).toBe(409)
  expect(beforeProgram.json()).toMatchObject({
    error: { code: 'programming_required' },
  })
  assertStatus(
    await post(`/api/assignments/${assignmentId}/program`, {}),
    200,
    'program assignment',
  )
  assertStatus(
    await post(`/api/assignments/${assignmentId}/deliver`, {}),
    200,
    'deliver without responsiva',
  )

  const media = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(media.json<{ status: string }>().status).toBe('delivered')
  const person = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(person.json<{ accessSituation: string }>().accessSituation).toBe(
    'complete',
  )
})

it('exige responsiva para entregar cuando el tipo la requiere', async () => {
  const typeId = await createType('Tipo con responsiva', {
    requiresResponsiva: true,
  })
  const { assignmentId } = await assignedMedia(typeId, 'RESP-1')
  const withoutResponsiva = await post(
    `/api/assignments/${assignmentId}/deliver`,
    {},
  )
  expect(withoutResponsiva.statusCode).toBe(409)
  expect(withoutResponsiva.json()).toMatchObject({
    error: { code: 'responsiva_required' },
  })
})
