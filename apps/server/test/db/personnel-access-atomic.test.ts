import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  createBaseStructure,
  createPerson,
  personPayload,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure

const accessPayload = () => ({
  floorAccess: [{ mediaTypeId: base.mediaTypeId, floorIds: [base.floorId] }],
  specialAccessIds: [base.specialAccessId],
})

type PersonAccessBody = {
  floorAccess: Array<{ floorId: string; mediaTypeId: string }>
  specialAccesses: Array<{ specialAccessId: string }>
}

async function getPerson(id: string) {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${id}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, 'get person')
  return response.json<{
    id: string
    position: string
    floorAccess: PersonAccessBody['floorAccess']
    specialAccesses: PersonAccessBody['specialAccesses']
  }>()
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-person-access-atomic-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('crea persona y accesos en la misma operación directa', async () => {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(adminCookie),
    payload: {
      ...personPayload(base, { email: 'alta.accesos@example.com' }),
      access: accessPayload(),
    },
  })
  assertStatus(response, 201, 'create person with access')
  const created = response.json<{ id: string }>()
  const person = await getPerson(created.id)
  expect(person.floorAccess).toHaveLength(1)
  expect(person.floorAccess[0]?.floorId).toBe(base.floorId)
  expect(person.specialAccesses[0]?.specialAccessId).toBe(base.specialAccessId)
})

it('revierte el alta cuando los accesos son inválidos', async () => {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(adminCookie),
    payload: {
      ...personPayload(base, { email: 'alta.invalida@example.com' }),
      access: {
        floorAccess: [
          {
            mediaTypeId: base.mediaTypeId,
            floorIds: ['00000000-0000-4000-8000-000000000000'],
          },
        ],
        specialAccessIds: [],
      },
    },
  })
  assertStatus(response, 422, 'create person with invalid access')
  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?search=alta.invalida@example.com&page=1&pageSize=20',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(list, 200, 'list personnel after failed create')
  expect(
    list
      .json<{ items: Array<{ email: string | null }> }>()
      .items.filter((item) => item.email === 'alta.invalida@example.com'),
  ).toHaveLength(0)
})

it('actualiza datos y accesos atómicamente en edición directa', async () => {
  const personId = await createPerson(ctx, adminCookie, base, {
    email: 'edicion.accesos@example.com',
  })
  const updated = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(adminCookie),
    payload: { position: 'Jefa', access: accessPayload() },
  })
  assertStatus(updated, 200, 'update person and access')
  const afterUpdate = await getPerson(personId)
  expect(afterUpdate.position).toBe('Jefa')
  expect(afterUpdate.floorAccess).toHaveLength(1)

  const invalid = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(adminCookie),
    payload: {
      position: 'Otro',
      access: {
        floorAccess: [],
        specialAccessIds: ['00000000-0000-4000-8000-000000000000'],
      },
    },
  })
  assertStatus(invalid, 422, 'update person with invalid access')
  const afterInvalid = await getPerson(personId)
  expect(afterInvalid.position).toBe('Jefa')
  expect(afterInvalid.floorAccess).toHaveLength(1)
  expect(afterInvalid.specialAccesses[0]?.specialAccessId).toBe(
    base.specialAccessId,
  )
})
