import { Client } from 'pg'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { ensureAppRole, runMigrations } from '../../src/db/migrate.js'

const EXPECTED_TABLES = [
  'access_media',
  'audit_events',
  'building_reference_media_types',
  'buildings',
  'capabilities',
  'directory_contacts',
  'document_templates',
  'floors',
  'instance_settings',
  'inventory_actions',
  'login_attempts',
  'media_assignments',
  'media_type_buildings',
  'media_type_floors',
  'media_type_special_accesses',
  'media_types',
  'notifications',
  'organizational_units',
  'person_floor_access',
  'person_special_access',
  'personnel',
  'provisional_access_entries',
  'provisional_access_reasons',
  'role_capabilities',
  'roles',
  'schedules',
  'sessions',
  'signed_documents',
  'special_accesses',
  'temporary_access_passes',
  'ticket_comments',
  'tickets',
  'user_scope_assignments',
  'users',
]

let owner: Client

beforeAll(async () => {
  const url = process.env.MIGRATION_DATABASE_URL
  if (!url) throw new Error('MIGRATION_DATABASE_URL is required')
  owner = new Client({ connectionString: url })
  await owner.connect()
  await owner.query('drop schema if exists public cascade')
  await owner.query('drop schema if exists legacy_import cascade')
  await owner.query('create schema public')
  await owner.query('drop schema if exists nexa_migrations cascade')
})

afterAll(async () => {
  await owner.end()
})

it('crea el rol de aplicación y aplica el esquema completo', async () => {
  await ensureAppRole(owner)
  await runMigrations(owner)
  await runMigrations(owner)

  const tables = await owner.query<{ tablename: string }>(
    `select tablename from pg_tables
     where schemaname = 'public' order by tablename`,
  )
  expect(tables.rows.map((row) => row.tablename)).toEqual(EXPECTED_TABLES)
})

it('el rol de aplicación tiene permisos limitados', async () => {
  const appUrl = process.env.DATABASE_URL
  if (!appUrl) throw new Error('DATABASE_URL is required')
  const appClient = new Client({ connectionString: appUrl })
  await appClient.connect()
  try {
    const inserted = await appClient.query<{ id: string }>(
      `insert into public.users (email, full_name, password_hash)
       values ('role-check@example.com', 'Role Check', 'hash')
       returning id`,
    )
    expect(inserted.rowCount).toBe(1)

    await expect(
      appClient.query('create table public.forbidden_table (id int)'),
    ).rejects.toThrow()
  } finally {
    await appClient.end()
  }
})
