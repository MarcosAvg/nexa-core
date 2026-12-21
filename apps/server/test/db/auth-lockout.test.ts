import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  admin,
  prepareTestDatabase,
  resetPlatformTables,
  type TestContext,
} from './helpers.js'

describe('límite de intentos', () => {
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

  it('bloquea temporalmente tras intentos fallidos consecutivos', async () => {
    await ctx.app.inject({ method: 'POST', url: '/api/setup', payload: admin })

    for (let attempt = 0; attempt < ctx.config.LOGIN_MAX_ATTEMPTS; attempt++) {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email: admin.email, password: 'incorrecta' },
      })
      expect(response.statusCode).toBe(401)
    }

    const locked = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: admin.email, password: admin.password },
    })
    expect(locked.statusCode).toBe(429)
    expect(locked.json()).toMatchObject({
      error: { code: 'too_many_attempts' },
    })
  })
})
