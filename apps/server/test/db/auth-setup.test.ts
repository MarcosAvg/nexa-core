import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  admin,
  prepareTestDatabase,
  resetPlatformTables,
  type TestContext,
} from './helpers.js'

describe('primer administrador', () => {
  let ctx: TestContext

  beforeAll(async () => {
    ctx = await prepareTestDatabase()
  })

  beforeEach(async () => {
    await resetPlatformTables()
  })

  afterAll(async () => {
    await ctx.close()
  })

  it('pide crear el primer administrador y lo crea una sola vez', async () => {
    const status = await ctx.app.inject({
      method: 'GET',
      url: '/api/setup/status',
    })
    expect(status.json()).toEqual({ required: true })

    const setup = await ctx.app.inject({
      method: 'POST',
      url: '/api/setup',
      payload: admin,
    })
    expect(setup.statusCode).toBe(201)
    expect(setup.json()).toMatchObject({
      user: { email: admin.email, fullName: admin.fullName },
    })
    expect(String(setup.headers['set-cookie'])).toContain('HttpOnly')

    const again = await ctx.app.inject({
      method: 'POST',
      url: '/api/setup',
      payload: { ...admin, email: 'otra@example.com' },
    })
    expect(again.statusCode).toBe(409)
    expect(again.json()).toMatchObject({
      error: { code: 'setup_complete' },
    })
  })
})
