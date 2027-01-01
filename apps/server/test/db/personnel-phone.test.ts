import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  createBaseStructure,
  personPayload,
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

it('guarda, busca y limpia el teléfono del personal', async () => {
  const invalid = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(adminCookie),
    payload: personPayload(base, { phone: 'Ext. 123' }),
  })
  expect(invalid.statusCode).toBe(400)

  const created = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(adminCookie),
    payload: personPayload(base, { phone: ' 812 020 1182 ' }),
  })
  assertStatus(created, 201, 'create person with phone')
  const person = created.json<{ id: string; phone: string | null }>()
  expect(person.phone).toBe('812 020 1182')

  const search = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?pageSize=100&search=812%20020',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(search, 200, 'search by phone')
  expect(
    search
      .json<{ items: Array<{ id: string }> }>()
      .items.map((item) => item.id),
  ).toContain(person.id)

  const cleared = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${person.id}`,
    headers: cookieHeaders(adminCookie),
    payload: { phone: null },
  })
  assertStatus(cleared, 200, 'clear phone')
  expect(cleared.json<{ phone: string | null }>().phone).toBeNull()
})
