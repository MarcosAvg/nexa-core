import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  assignMedia,
  createBaseStructure,
  createMedia,
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let adminCookie: string
let base: BaseStructure
let personId: string

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  personId = await createPerson(ctx, adminCookie, base)
})

afterAll(async () => {
  await ctx.close()
})

async function mediaStatus(mediaId: string): Promise<string> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(adminCookie),
  })
  return response.json<{ status: string }>().status
}

it('da de baja un medio, cierra su asignación y permite reactivarlo', async () => {
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-RETIRE',
  })
  const firstAssignmentId = await assignMedia(
    ctx,
    adminCookie,
    mediaId,
    personId,
  )
  const retired = await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${mediaId}/retire`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(retired, 200, 'retire media')
  expect(retired.json<{ status: string }>().status).toBe('retired')
  expect(await mediaStatus(mediaId)).toBe('retired')

  const history = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${mediaId}/assignments`,
    headers: cookieHeaders(adminCookie),
  })
  expect(
    history.json<{
      items: { id: string; endedAt: string | null; endReason: string | null }[]
    }>().items,
  ).toContainEqual(
    expect.objectContaining({
      id: firstAssignmentId,
      endedAt: expect.any(String),
      endReason: 'retired',
    }),
  )

  const reactivated = await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${mediaId}/reactivate`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(reactivated, 200, 'reactivate media')
  expect(
    reactivated.json<{ status: string; identifier: string }>(),
  ).toMatchObject({ status: 'available', identifier: 'MED-RETIRE' })

  const again = await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${mediaId}/reactivate`,
    headers: cookieHeaders(adminCookie),
  })
  expect(again.statusCode).toBe(409)
  expect(again.json()).toMatchObject({ error: { code: 'invalid_state' } })

  const secondAssignmentId = await assignMedia(
    ctx,
    adminCookie,
    mediaId,
    personId,
  )
  expect(secondAssignmentId).not.toBe(firstAssignmentId)
  expect(await mediaStatus(mediaId)).toBe('assigned')
})
