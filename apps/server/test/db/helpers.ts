import type { FastifyInstance } from 'fastify'
import { Client } from 'pg'

import { buildApp } from '../../src/app.js'
import { createAuthService } from '../../src/auth/service.js'
import { parseConfig, type AppConfig } from '../../src/config.js'
import type { Database } from '../../src/db/client.js'
import { createDb } from '../../src/db/client.js'
import { ensureAppRole, runMigrations } from '../../src/db/migrate.js'
import { sql } from 'drizzle-orm'

export const admin = {
  email: 'admin@example.com',
  fullName: 'Administradora Inicial',
  password: 'contraseña-inicial-segura',
}

export type TestContext = {
  app: FastifyInstance
  config: AppConfig
  db: Database
  close: () => Promise<void>
}

export async function resetTestDatabase(): Promise<void> {
  const ownerUrl = process.env.MIGRATION_DATABASE_URL
  if (!ownerUrl) throw new Error('MIGRATION_DATABASE_URL is required')

  const owner = new Client({ connectionString: ownerUrl })
  await owner.connect()
  try {
    await owner.query('drop schema if exists public cascade')
    await owner.query('drop schema if exists legacy_import cascade')
    await owner.query('create schema public')
    await owner.query('drop schema if exists nexa_migrations cascade')
    await ensureAppRole(owner)
    await runMigrations(owner)
  } finally {
    await owner.end()
  }
}

export async function prepareTestDatabase(): Promise<TestContext> {
  await resetTestDatabase()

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

  return {
    app,
    config,
    db,
    close: async () => {
      await app.close()
      await pool.end()
    },
  }
}

export async function resetPlatformTables(): Promise<void> {
  const ownerUrl = process.env.MIGRATION_DATABASE_URL
  if (!ownerUrl) throw new Error('MIGRATION_DATABASE_URL is required')
  const owner = new Client({ connectionString: ownerUrl })
  await owner.connect()
  try {
    await owner.query(
      'truncate table public.login_attempts, public.users restart identity cascade',
    )
  } finally {
    await owner.end()
  }
}

export function cookieFrom(response: {
  headers: Record<string, unknown>
}): string {
  const header = response.headers['set-cookie']
  const raw = Array.isArray(header) ? header[0] : header
  if (typeof raw !== 'string') throw new Error('Set-Cookie header missing')
  return raw.split(';')[0] ?? raw
}
