import { sql } from 'drizzle-orm'

import { buildApp } from '../src/app.js'
import { createAuthService } from '../src/auth/service.js'
import { parseConfig } from '../src/config.js'
import { createDb } from '../src/db/client.js'
import { loadRootEnv } from '../src/env.js'
import { DEMO_PASSWORD } from './seed/fixtures.js'
import { runSeed } from './seed/run.js'

async function main() {
  loadRootEnv()
  if (process.env.NODE_ENV === 'production') {
    throw new Error('La seed de desarrollo no se ejecuta en producción.')
  }
  const config = parseConfig(process.env)
  const { pool, db } = createDb(config.DATABASE_URL)
  const auth = createAuthService({ db, config })
  const app = await buildApp({
    config,
    auth,
    db,
    logger: false,
    readiness: async () => {
      await db.execute(sql`select 1`)
    },
  })
  try {
    const summary = await runSeed(app)
    console.log(
      `Seed completada: ${summary.peopleCount} personas, ${summary.mediaCount} medios y tiquetes de ejemplo.`,
    )
    console.log(`Administración: ${summary.admin.email}`)
    for (const account of summary.accounts) {
      console.log(`- ${account.email} (${account.fullName})`)
    }
    console.log(`Contraseña demo: ${DEMO_PASSWORD}`)
  } finally {
    await app.close()
    await pool.end()
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
