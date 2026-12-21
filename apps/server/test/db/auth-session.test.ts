import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  admin,
  cookieFrom,
  prepareTestDatabase,
  resetPlatformTables,
  type TestContext,
} from './helpers.js'

describe('sesiones de acceso', () => {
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

  it('inicia y cierra sesión con cookie opaca', async () => {
    await ctx.app.inject({ method: 'POST', url: '/api/setup', payload: admin })

    const wrong = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: admin.email, password: 'incorrecta' },
    })
    expect(wrong.statusCode).toBe(401)

    const login = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: admin.email, password: admin.password },
    })
    expect(login.statusCode).toBe(200)
    const cookie = cookieFrom(login)

    const me = await ctx.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    })
    expect(me.statusCode).toBe(200)
    expect(me.json()).toMatchObject({ user: { email: admin.email } })

    const logout = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie },
    })
    expect(logout.statusCode).toBe(204)

    const afterLogout = await ctx.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    })
    expect(afterLogout.statusCode).toBe(401)
  })
})
