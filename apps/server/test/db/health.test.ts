import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { buildApp } from '../../src/app.js'
import { createAuthService } from '../../src/auth/service.js'
import { createDb } from '../../src/db/client.js'
import { parseConfig } from '../../src/config.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

describe('salud del servicio', () => {
  let ctx: TestContext

  beforeAll(async () => {
    ctx = await prepareTestDatabase()
  })

  afterAll(async () => {
    await ctx.close()
  })

  it('reporta vivo y listo con base disponible', async () => {
    const live = await ctx.app.inject({
      method: 'GET',
      url: '/api/health/live',
    })
    expect(live.statusCode).toBe(200)
    expect(live.json()).toEqual({ status: 'ok' })

    const ready = await ctx.app.inject({
      method: 'GET',
      url: '/api/health/ready',
    })
    expect(ready.statusCode).toBe(200)
    expect(ready.json()).toEqual({ status: 'ready' })
  })

  it('responde 503 cuando la base no está disponible', async () => {
    const config = parseConfig(process.env)
    const { pool, db } = createDb(config.DATABASE_URL)
    const app = await buildApp({
      config,
      auth: createAuthService({ db, config }),
      db,
      readiness: async () => {
        throw new Error('database down')
      },
    })
    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/health/ready',
      })
      expect(response.statusCode).toBe(503)
      expect(response.json()).toEqual({ status: 'not_ready' })
    } finally {
      await app.close()
      await pool.end()
    }
  })

  it('responde 404 JSON en rutas de API inexistentes', async () => {
    const response = await ctx.app.inject({
      method: 'GET',
      url: '/api/no-existe',
    })
    expect(response.statusCode).toBe(404)
    expect(response.json()).toMatchObject({
      error: { code: 'not_found' },
    })
  })
})
