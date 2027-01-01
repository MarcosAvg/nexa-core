import { Client } from 'pg'

import { ensureAppRole, runMigrations } from '../src/db/migrate.js'
import { loadRootEnv } from '../src/env.js'

loadRootEnv()

async function main() {
  const connectionString = process.env.MIGRATION_DATABASE_URL
  if (!connectionString) throw new Error('MIGRATION_DATABASE_URL is required')

  const client = new Client({ connectionString })
  await client.connect()
  try {
    await client.query('drop schema if exists public cascade')
    await client.query('drop schema if exists legacy_import cascade')
    await client.query('create schema public')
    await client.query('drop schema if exists nexa_migrations cascade')
    await ensureAppRole(client)
    await runMigrations(client)
    console.log('Database reset complete')
  } finally {
    await client.end()
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
