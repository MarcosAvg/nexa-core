import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createScopedUser,
  setupAdmin,
} from './api-helpers.js'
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
let otherSpecialId: string
let scopedManagerCookie: string

const accessPayload = () => ({
  floorAccess: [{ mediaTypeId: base.mediaTypeId, floorIds: [base.floorId] }],
  specialAccess: [
    { mediaTypeId: base.mediaTypeId, specialAccessIds: [base.specialAccessId] },
  ],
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
  const building = await ctx.app.inject({
    method: 'POST',
    url: '/api/buildings',
    headers: cookieHeaders(adminCookie),
    payload: { name: 'Edificio Ajeno' },
  })
  assertStatus(building, 201, 'create other building')
  const special = await ctx.app.inject({
    method: 'POST',
    url: '/api/special-accesses',
    headers: cookieHeaders(adminCookie),
    payload: {
      buildingId: building.json<{ id: string }>().id,
      name: 'Acceso ajeno',
    },
  })
  assertStatus(special, 201, 'create other special access')
  otherSpecialId = special.json<{ id: string }>().id
  const manager = await createScopedUser(ctx, adminCookie, {
    email: 'manager.scope.access@example.com',
    password: 'contraseña-scope-1',
    roleName: 'Gestor alcance acceso',
    capabilities: ['personnel.manage', 'personnel.view'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  scopedManagerCookie = manager.cookie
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
        specialAccess: [],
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
        specialAccess: [
          {
            mediaTypeId: base.mediaTypeId,
            specialAccessIds: ['00000000-0000-4000-8000-000000000000'],
          },
        ],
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

it('revierte el alta si los accesos quedan fuera del alcance', async () => {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(scopedManagerCookie),
    payload: {
      ...personPayload(base, { email: 'fuera.alcance.alta@example.com' }),
      access: {
        floorAccess: [],
        specialAccess: [
          { mediaTypeId: base.mediaTypeId, specialAccessIds: [otherSpecialId] },
        ],
      },
    },
  })
  assertStatus(response, 404, 'create person with out-of-scope access')
  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?search=fuera.alcance.alta@example.com&page=1&pageSize=20',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(list, 200, 'list after out-of-scope create')
  expect(
    list
      .json<{ items: Array<{ email: string | null }> }>()
      .items.filter((item) => item.email === 'fuera.alcance.alta@example.com'),
  ).toHaveLength(0)
})

it('revierte la edición si los accesos quedan fuera del alcance', async () => {
  const personId = await createPerson(ctx, adminCookie, base, {
    email: 'fuera.alcance.edicion@example.com',
    position: 'Original',
  })
  const response = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(scopedManagerCookie),
    payload: {
      position: 'Ajena',
      access: {
        floorAccess: [],
        specialAccess: [
          { mediaTypeId: base.mediaTypeId, specialAccessIds: [otherSpecialId] },
        ],
      },
    },
  })
  assertStatus(response, 404, 'update person with out-of-scope access')
  const person = await getPerson(personId)
  expect(person.position).toBe('Original')
  expect(person.specialAccesses).toHaveLength(0)
})
