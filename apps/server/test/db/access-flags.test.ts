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

it('aplica folio, programación y responsiva según el tipo de medio', async () => {
  const type = await post('/api/media-types', {
    name: 'Tipo con programación',
    buildingIds: [base.buildingId],
    requiresProgramming: true,
    requiresResponsiva: false,
    requiresIdentifier: true,
  })
  assertStatus(type, 201, 'create media type')
  const typeId = type.json<{ id: string }>().id

  const missingIdentifier = await post('/api/access-media', {
    mediaTypeId: typeId,
    identifier: null,
  })
  expect(missingIdentifier.statusCode).toBe(422)
  expect(missingIdentifier.json()).toMatchObject({
    error: { code: 'identifier_required' },
  })

  const created = await post('/api/access-media', {
    mediaTypeId: typeId,
    identifier: 'PROG-1',
  })
  assertStatus(created, 201, 'create media')
  const mediaId = created.json<{ id: string }>().id
  const personId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Programa',
  })
  await setPersonAccess(ctx, adminCookie, personId, [
    { mediaTypeId: typeId, floorIds: [base.floorId] },
  ])
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, personId)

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

  const requiresResponsiva = await post('/api/media-types', {
    name: 'Tipo con responsiva',
    buildingIds: [base.buildingId],
    requiresResponsiva: true,
  })
  const responsivaTypeId = requiresResponsiva.json<{ id: string }>().id
  const responsivaMedia = await post('/api/access-media', {
    mediaTypeId: responsivaTypeId,
    identifier: 'RESP-1',
  })
  const mediaId2 = responsivaMedia.json<{ id: string }>().id
  const assignmentId2 = await assignMedia(ctx, adminCookie, mediaId2, personId)
  const withoutResponsiva = await post(
    `/api/assignments/${assignmentId2}/deliver`,
    {},
  )
  expect(withoutResponsiva.statusCode).toBe(409)
  expect(withoutResponsiva.json()).toMatchObject({
    error: { code: 'responsiva_required' },
  })
})
