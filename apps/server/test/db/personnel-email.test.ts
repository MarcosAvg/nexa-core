import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  createBaseStructure,
  personPayload,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-personnel-email-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('guarda, normaliza, busca y limpia el correo del personal', async () => {
  const invalid = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(adminCookie),
    payload: personPayload(base, { email: 'no-es-correo' }),
  })
  expect(invalid.statusCode).toBe(400)

  const created = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(adminCookie),
    payload: personPayload(base, {
      firstName: 'Correo',
      lastName: 'Único',
      email: '  Correo@Example.COM ',
    }),
  })
  assertStatus(created, 201, 'create person with email')
  const person = created.json<{ id: string; email: string | null }>()
  expect(person.email).toBe('correo@example.com')

  const search = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?pageSize=100&search=correo@example.com',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(search, 200, 'search personnel by email')
  expect(
    search
      .json<{ items: Array<{ id: string }> }>()
      .items.map((item) => item.id),
  ).toContain(person.id)

  const cleared = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${person.id}`,
    headers: cookieHeaders(adminCookie),
    payload: { email: null },
  })
  assertStatus(cleared, 200, 'clear personnel email')
  expect(cleared.json<{ email: string | null }>().email).toBeNull()
})
