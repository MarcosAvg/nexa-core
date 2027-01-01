import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let adminCookie: string

const KONE = '11111111-1111-4111-8111-111111111111'
const P2000 = '22222222-2222-4222-8222-222222222222'
const ZKBIO = '33333333-3333-4333-8333-333333333333'
const PERSON = '44444444-4444-4444-8444-444444444444'
const MEDIA = '55555555-5555-4555-8555-555555555555'
const ASSIGNMENT = '66666666-6666-4666-8666-666666666666'
const now = '2026-01-01T00:00:00.000Z'

const SNAPSHOT_ROWS: Array<[string, string, Record<string, unknown>]> = [
  ['buildings', '1', { id: 1, name: 'Torre Administrativa', sort_order: 1 }],
  ['buildings', '3', { id: 3, name: 'Biblioteca Central', sort_order: 2 }],
  ['floors', '10', { id: 10, building_id: 1, label: '9', sort_order: 9 }],
  [
    'floors',
    '184',
    { id: 184, building_id: 3, label: 'Sótano', sort_order: 0 },
  ],
  ['dependencies', '1', { id: 1, name: 'Dependencia', sort_order: 1 }],
  [
    'schedules',
    '1',
    {
      id: 1,
      name: 'Lunes a Viernes',
      days: ['Lunes', 'Viernes'],
      sort_order: 1,
    },
  ],
  [
    'access_media_types',
    KONE,
    {
      id: KONE,
      name: 'KONE',
      color: 'sky',
      active: true,
      sort_order: 1,
      requires_programming: true,
      requires_responsiva: true,
      requires_identifier: true,
    },
  ],
  [
    'access_media_types',
    P2000,
    {
      id: P2000,
      name: 'P2000',
      color: 'emerald',
      active: true,
      sort_order: 2,
      requires_programming: true,
      requires_responsiva: true,
      requires_identifier: true,
    },
  ],
  [
    'access_media_types',
    ZKBIO,
    {
      id: ZKBIO,
      name: 'ZKBIO',
      color: 'indigo',
      active: true,
      sort_order: 3,
      requires_programming: true,
      requires_responsiva: true,
      requires_identifier: true,
    },
  ],
  [
    'access_media_type_buildings',
    `${KONE}:1`,
    { media_type_id: KONE, building_id: 1 },
  ],
  [
    'access_media_type_buildings',
    `${P2000}:1`,
    { media_type_id: P2000, building_id: 1 },
  ],
  [
    'access_media_type_buildings',
    `${ZKBIO}:3`,
    { media_type_id: ZKBIO, building_id: 3 },
  ],
  [
    'personnel',
    PERSON,
    {
      id: PERSON,
      first_name: 'Ana',
      last_name: 'Prueba',
      employee_no: 'EMP-1',
      email: null,
      area: null,
      position: null,
      dependency_id: 1,
      building_id: 1,
      floor: '9',
      schedule_id: 1,
      entry_time: '08:00:00',
      exit_time: '17:00:00',
      status: 'active',
      created_at: now,
      updated_at: now,
    },
  ],
  [
    'access_media',
    MEDIA,
    {
      id: MEDIA,
      media_type_id: KONE,
      identifier: '100',
      status: 'active',
      responsiva_status: 'legacy',
      programming_status: 'done',
      created_at: now,
      updated_at: now,
    },
  ],
  [
    'access_assignments',
    ASSIGNMENT,
    {
      id: ASSIGNMENT,
      person_id: PERSON,
      media_type_id: KONE,
      access_media_id: MEDIA,
      status: 'active',
      assigned_at: now,
      revoked_at: null,
    },
  ],
  [
    'access_assignment_permissions',
    '1',
    {
      id: 1,
      assignment_id: ASSIGNMENT,
      resource_type: 'floor',
      building_id: 1,
      floor_id: 10,
      special_access_id: null,
      permission: 'allow',
    },
  ],
  [
    'enlaces',
    '1',
    {
      id: '77777777-7777-4777-8777-777777777777',
      person_id: PERSON,
      extension: '12345',
    },
  ],
]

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
