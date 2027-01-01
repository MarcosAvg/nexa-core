import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'
import {
  MEDIA,
  PERSON,
  PERSON2,
  SNAPSHOT_ROWS,
} from './legacy-import-fixture.js'

let ctx: TestContext
let adminCookie: string

async function insertSnapshotRow(
  table: string,
  sourceId: string,
  data: Record<string, unknown>,
) {
  await ctx.db.execute(sql`
    insert into legacy_import.snapshots (table_name, source_id, data)
    values (${table}, ${sourceId}, ${JSON.stringify(data)}::jsonb)
    on conflict (table_name, source_id) do update set data = excluded.data
  `)
}

async function seedSnapshots() {
  for (const [table, sourceId, data] of SNAPSHOT_ROWS) {
    await insertSnapshotRow(table, sourceId, data)
  }
  await ctx.db.execute(sql`
    update legacy_import.state
    set status = 'snapshot_ready', snapshot_at = now()
    where id = true
  `)
}

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
})

afterAll(async () => {
  await ctx.close()
})

async function resolveAll() {
  const diagnose = await ctx.app.inject({
    method: 'POST',
    url: '/api/legacy-import/diagnose',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(diagnose, 200, 'diagnose')
  expect(diagnose.json<{ pendingConflicts: number }>().pendingConflicts).toBe(1)
  const conflicts = await ctx.app.inject({
    method: 'GET',
    url: '/api/legacy-import/conflicts',
    headers: cookieHeaders(adminCookie),
  })
  expect(conflicts.json<{ items: unknown[] }>().items).toHaveLength(1)
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: '/api/legacy-import/conflicts/resolve',
    headers: cookieHeaders(adminCookie),
    payload: { all: true, action: 'resolve' },
  })
  assertStatus(resolved, 200, 'resolve conflicts')
  expect(resolved.json<{ updated: number }>().updated).toBe(1)
}

async function runAllSteps() {
  for (const step of [
    'catalogs',
    'accounts',
    'personnel',
    'media',
    'documents',
    'tickets',
    'validate',
  ]) {
    const run = await ctx.app.inject({
      method: 'POST',
      url: `/api/legacy-import/steps/${step}/run`,
      headers: cookieHeaders(adminCookie),
    })
    assertStatus(run, 200, `run step ${step}`)
  }
}

async function assertImported() {
  const person = await ctx.db.execute(sql`
    select area_team, position, phone, administrative_status
    from public.personnel where id = ${PERSON}
  `)
  expect(person.rows[0]).toMatchObject({
    area_team: 'No especificado',
    position: 'No especificado',
    phone: '12345',
    administrative_status: 'active',
  })
  const normalized = await ctx.db.execute(sql`
    select first_name, last_name, area_team, position
    from public.personnel where id = ${PERSON2}
  `)
  expect(normalized.rows[0]).toMatchObject({
    first_name: 'Ana de la Cruz',
    last_name: 'Perez Ortiz',
    area_team: 'OIC igualdad de inclusion',
    position: 'Analista de R.H.',
  })
  const media = await ctx.db.execute(
    sql`select status from public.access_media where id = ${MEDIA}`,
  )
  expect(media.rows[0]).toMatchObject({ status: 'delivered' })
  const docs = await ctx.db.execute(sql`
    select kind from public.signed_documents where access_media_id = ${MEDIA}
  `)
  expect(docs.rows).toEqual([{ kind: 'legacy' }])
  const floors = await ctx.db.execute(sql`
    select count(*)::int as count from public.person_floor_access where person_id = ${PERSON}
  `)
  expect(floors.rows[0]).toMatchObject({ count: 1 })
  const documentRun = await ctx.db.execute(sql`
    select processed, total, details from legacy_import.step_runs
    where step = 'documents'
  `)
  expect(documentRun.rows[0]).toMatchObject({
    processed: 1,
    total: 1,
    details: {
      pdf: { processed: 0, total: 0 },
      legacy: { processed: 1, total: 1 },
    },
  })
}

it('diagnostica, resuelve conflictos e importa un snapshot mínimo', async () => {
  const denied = await ctx.app.inject({
    method: 'GET',
    url: '/api/legacy-import/status',
  })
  expect(denied.statusCode).toBe(401)
  await seedSnapshots()
  await resolveAll()
  await runAllSteps()
  const finish = await ctx.app.inject({
    method: 'POST',
    url: '/api/legacy-import/finish',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(finish, 200, 'finish import')
  await assertImported()
})
