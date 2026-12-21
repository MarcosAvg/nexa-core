import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { admin, prepareTestDatabase, type TestContext } from './helpers.js'

describe('protección de rutas', () => {
  let ctx: TestContext

  beforeAll(async () => {
    ctx = await prepareTestDatabase()
  })

  afterAll(async () => {
    await ctx.close()
  })

  it('rechaza acceso sin sesión', async () => {
    const me = await ctx.app.inject({ method: 'GET', url: '/api/auth/me' })
    expect(me.statusCode).toBe(401)
    expect(me.json()).toMatchObject({ error: { code: 'unauthenticated' } })
  })

  it('rechaza mutaciones de otro origen', async () => {
    const forged = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin: 'https://otro.example' },
      payload: { email: admin.email, password: admin.password },
    })
    expect(forged.statusCode).toBe(403)
    expect(forged.json()).toMatchObject({
      error: { code: 'forbidden_origin' },
    })
  })
})
