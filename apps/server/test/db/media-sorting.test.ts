import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  createBaseStructure,
  createMedia,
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

it('ordena medios por folio con criterio natural', async () => {
  const type = await ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(adminCookie),
    payload: { name: 'Tipo para orden natural', buildingIds: [] },
  })
  assertStatus(type, 201, 'create sorting media type')
  const mediaTypeId = type.json<{ id: string }>().id
  for (const identifier of ['MED-10', 'MED-2', 'MED-A']) {
    await createMedia(ctx, adminCookie, base, { mediaTypeId, identifier })
  }
  const withoutFolio = await ctx.app.inject({
    method: 'POST',
    url: '/api/access-media',
    headers: cookieHeaders(adminCookie),
    payload: { mediaTypeId, identifier: null },
  })
  assertStatus(withoutFolio, 201, 'create media without identifier')
  const list = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media?pageSize=100&mediaTypeId=${mediaTypeId}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(list, 200, 'list sorted media')
  const identifiers = list
    .json<{ items: Array<{ identifier: string | null }> }>()
    .items.map((item) => item.identifier)
  expect(identifiers).toEqual(['MED-2', 'MED-10', 'MED-A', null])
})
