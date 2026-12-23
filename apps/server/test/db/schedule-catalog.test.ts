import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createRole,
  createUser,
  login,
  setupAdmin,
} from './api-helpers.js'
import {
  createBaseStructure,
  personPayload,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure

async function createUserWithCapabilities(
  email: string,
  capabilities: string[],
): Promise<string> {
  const roleId = await createRole(
    ctx,
    adminCookie,
    `Rol ${email}`,
    capabilities,
  )
  await createUser(ctx, adminCookie, {
    email,
    fullName: 'Usuario de prueba',
    password: 'contraseña-horarios-1',
    roleId,
  })
  return login(ctx, email, 'contraseña-horarios-1')
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-schedule-catalog-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('crea, valida y actualiza horarios', async () => {
  const created = await ctx.app.inject({
    method: 'POST',
    url: '/api/schedules',
    headers: cookieHeaders(adminCookie),
    payload: { name: 'Medio tiempo', days: [5, 1, 3] },
  })
  assertStatus(created, 201, 'create schedule')
  const schedule = created.json<{
    id: string
    name: string
    days: number[]
  }>()
  expect(schedule.days).toEqual([1, 3, 5])

  const invalid = await ctx.app.inject({
    method: 'POST',
    url: '/api/schedules',
    headers: cookieHeaders(adminCookie),
    payload: { name: 'Inválido', days: [0, 8] },
  })
  expect(invalid.statusCode).toBe(400)

  const duplicate = await ctx.app.inject({
    method: 'POST',
    url: '/api/schedules',
    headers: cookieHeaders(adminCookie),
    payload: { name: 'medio TIEMPO', days: [1, 2] },
  })
  expect(duplicate.statusCode).toBe(409)

  const updated = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/schedules/${schedule.id}`,
    headers: cookieHeaders(adminCookie),
    payload: { days: [2, 4] },
  })
  assertStatus(updated, 200, 'update schedule')
  expect(updated.json<{ days: number[] }>().days).toEqual([2, 4])
})

it('exige capacidades para consultar y administrar horarios', async () => {
  const readerCookie = await createUserWithCapabilities(
    'schedules-reader@example.com',
    ['structure.view'],
  )
  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/schedules',
    headers: cookieHeaders(readerCookie),
  })
  assertStatus(list, 200, 'list schedules')
  expect(
    list.json<{ items: Array<{ id: string }> }>().items.map((item) => item.id),
  ).toContain(base.scheduleId)

  const forbidden = await ctx.app.inject({
    method: 'POST',
    url: '/api/schedules',
    headers: cookieHeaders(readerCookie),
    payload: { name: 'Sin permiso', days: [1] },
  })
  expect(forbidden.statusCode).toBe(403)

  const hiddenCookie = await createUserWithCapabilities(
    'schedules-hidden@example.com',
    ['tickets.view'],
  )
  const hidden = await ctx.app.inject({
    method: 'GET',
    url: '/api/schedules',
    headers: cookieHeaders(hiddenCookie),
  })
  expect(hidden.statusCode).toBe(403)
})

it('asigna un horario preestablecido al personal y lo protege en uso', async () => {
  const created = await ctx.app.inject({
    method: 'POST',
    url: '/api/schedules',
    headers: cookieHeaders(adminCookie),
    payload: { name: 'Fines de semana', days: [6, 7] },
  })
  assertStatus(created, 201, 'create weekend schedule')
  const schedule = created.json<{ id: string }>()

  const person = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(adminCookie),
    payload: personPayload(base, {
      firstName: 'Horario',
      lastName: 'Asignado',
      scheduleId: schedule.id,
    }),
  })
  assertStatus(person, 201, 'create person with schedule')
  const body = person.json<{
    id: string
    scheduleId: string | null
    scheduleName: string | null
    scheduleDays: number[]
  }>()
  expect(body).toMatchObject({
    scheduleId: schedule.id,
    scheduleName: 'Fines de semana',
    scheduleDays: [6, 7],
  })

  const inUse = await ctx.app.inject({
    method: 'DELETE',
    url: `/api/schedules/${schedule.id}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(inUse.statusCode).toBe(409)
  expect(inUse.json()).toMatchObject({ error: { code: 'in_use' } })

  const moved = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${body.id}`,
    headers: cookieHeaders(adminCookie),
    payload: { scheduleId: base.scheduleId },
  })
  assertStatus(moved, 200, 'move person to base schedule')
  expect(moved.json<{ scheduleName: string }>().scheduleName).toBe(
    'Lunes a viernes',
  )

  const removed = await ctx.app.inject({
    method: 'DELETE',
    url: `/api/schedules/${schedule.id}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(removed.statusCode).toBe(204)
})
