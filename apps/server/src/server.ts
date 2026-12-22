import { sql } from 'drizzle-orm'

import { buildApp } from './app.js'
import { createAuthService } from './auth/service.js'
import { parseConfig } from './config.js'
import { createDb } from './db/client.js'
import { loadRootEnv } from './env.js'

async function main() {
  loadRootEnv()
  const config = parseConfig(process.env)
  const { pool, db } = createDb(config.DATABASE_URL)
  const auth = createAuthService({ db, config })

  const app = await buildApp({
    config,
    auth,
    db,
    readiness: async () => {
      await db.execute(sql`select 1`)
    },
  })

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'shutting down')
    await app.close()
    await pool.end()
  }
  process.once('SIGTERM', () => void shutdown('SIGTERM'))
  process.once('SIGINT', () => void shutdown('SIGINT'))

  await app.listen({ host: config.HOST, port: config.PORT })
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
