import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { Client } from 'pg'

import { loadRootEnv } from '../env.js'

const MIGRATIONS_DIR = fileURLToPath(
  new URL('../../db/migrations', import.meta.url),
)
const MIGRATION_LOCK_KEY = 1_096_112_450 // "NEXA"
const APP_ROLE = 'nexa_app'

export type MigrationSource = {
  name: string
  sql: string
  checksum: string
}

export function readMigrationSources(
  migrationsDir = MIGRATIONS_DIR,
): MigrationSource[] {
  return readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((name) => {
      const sql = readFileSync(join(migrationsDir, name), 'utf8')
      const checksum = createHash('sha256').update(sql).digest('hex')
      return { name, sql, checksum }
    })
}

async function createAppRole(
  client: Client,
  appUser: string,
  appPassword: string,
) {
  const statement = await client.query<{ sql: string }>(
    `select format(
      'create role %I login password %L nosuperuser nocreatedb nocreaterole noreplication nobypassrls',
      $1::text,
      $2::text
    ) as sql`,
    [appUser, appPassword],
  )
  const sql = statement.rows[0]?.sql
  if (!sql) throw new Error('Could not build the application role statement')
  await client.query(sql)
}

export async function ensureAppRole(
  client: Client,
  appPassword = process.env.NEXA_APP_PASSWORD,
): Promise<void> {
  const existing = await client.query<{ rolcanlogin: boolean }>(
    'select rolcanlogin from pg_roles where rolname = $1',
    [APP_ROLE],
  )

  if (existing.rowCount === 0) {
    if (!appPassword) {
      throw new Error(
        `Role ${APP_ROLE} does not exist; set NEXA_APP_PASSWORD to create it`,
      )
    }
    await createAppRole(client, APP_ROLE, appPassword)
    return
  }

  if (!existing.rows[0]?.rolcanlogin) {
    throw new Error(`Role ${APP_ROLE} exists but cannot log in`)
  }
}

async function recordMigration(client: Client, source: MigrationSource) {
  await client.query(
    'insert into nexa_migrations.schema_migrations (name, checksum) values ($1, $2)',
    [source.name, source.checksum],
  )
}

async function verifyHistory(
  client: Client,
  sources: MigrationSource[],
): Promise<Set<string>> {
  const result = await client.query<{ name: string; checksum: string }>(
    'select name, checksum from nexa_migrations.schema_migrations',
  )
  const applied = new Map(result.rows.map((row) => [row.name, row.checksum]))
  const known = new Set(sources.map((source) => source.name))

  for (const source of sources) {
    const stored = applied.get(source.name)
    if (stored !== undefined && stored !== source.checksum) {
      throw new Error(`Applied migration ${source.name} was modified`)
    }
  }
  for (const name of applied.keys()) {
    if (!known.has(name)) {
      throw new Error(`Applied migration ${name} is missing from the directory`)
    }
  }

  return new Set(applied.keys())
}

async function applyMigration(client: Client, source: MigrationSource) {
  await client.query('begin')
  try {
    await client.query(source.sql)
    await recordMigration(client, source)
    await client.query('commit')
  } catch (error) {
    await client.query('rollback')
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Migration ${source.name} failed: ${message}`)
  }
  console.log(`Applied ${source.name}`)
}

export async function runMigrations(
  client: Client,
  migrationsDir = MIGRATIONS_DIR,
): Promise<void> {
  await client.query('select pg_advisory_lock($1)', [MIGRATION_LOCK_KEY])
  try {
    await client.query('create schema if not exists nexa_migrations')
    await client.query(`
      create table if not exists nexa_migrations.schema_migrations (
        name text primary key,
        checksum text not null,
        applied_at timestamptz not null default now()
      )
    `)

    const sources = readMigrationSources(migrationsDir)
    const applied = await verifyHistory(client, sources)
    for (const source of sources) {
      if (!applied.has(source.name)) await applyMigration(client, source)
    }
  } finally {
    await client.query('select pg_advisory_unlock($1)', [MIGRATION_LOCK_KEY])
  }
}

export async function migrateFromEnvironment(): Promise<void> {
  loadRootEnv()
  const connectionString = process.env.MIGRATION_DATABASE_URL
  if (!connectionString) {
    throw new Error('MIGRATION_DATABASE_URL is required')
  }

  const client = new Client({ connectionString })
  await client.connect()
  try {
    await ensureAppRole(client)
    await runMigrations(client)
  } finally {
    await client.end()
  }
}

const entrypoint = process.argv[1]
if (entrypoint && import.meta.url === pathToFileURL(entrypoint).href) {
  migrateFromEnvironment().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
