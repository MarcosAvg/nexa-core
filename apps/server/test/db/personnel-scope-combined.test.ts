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
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure

async function postId(
  url: string,
  payload: Record<string, unknown>,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url,
    headers: cookieHeaders(adminCookie),
    payload,
  })
  assertStatus(response, 201, `POST ${url}`)
  return response.json<{ id: string }>().id
}

type ScopeEntities = {
  north: { buildingId: string; floorId: string }
  units: { parentId: string; childId: string; otherId: string }
}

async function createScopeEntities(suffix: string): Promise<ScopeEntities> {
  const buildingId = await postId('/api/buildings', {
    name: `Edificio Norte ${suffix}`,
  })
  const floorId = await postId('/api/floors', {
    buildingId,
    name: `Piso Norte ${suffix}`,
  })
  const parentId = await postId('/api/organizational-units', {
    unitTypeId: base.orgTypeId,
    name: `Operaciones ${suffix}`,
  })
  const childId = await postId('/api/organizational-units', {
    unitTypeId: base.orgTypeId,
    name: `Seguridad ${suffix}`,
    parentId,
  })
  const otherId = await postId('/api/organizational-units', {
    unitTypeId: base.orgTypeId,
    name: `Administración ${suffix}`,
  })
  return {
    north: { buildingId, floorId },
    units: { parentId, childId, otherId },
  }
}

async function createScopedCookie(input: {
  name: string
  email: string
  password: string
  capabilities: string[]
  entries: Array<{ kind: 'location' | 'organizational'; id: string }>
}): Promise<string> {
  const roleId = await createRole(
    ctx,
    adminCookie,
    input.name,
    input.capabilities,
  )
  const userId = await createUser(ctx, adminCookie, {
    email: input.email,
    fullName: input.name,
    password: input.password,
    roleId,
  })
  await ctx.app.inject({
    method: 'PUT',
    url: `/api/users/${userId}/scope`,
    headers: cookieHeaders(adminCookie),
    payload: { entries: input.entries },
  })
  return login(ctx, input.email, input.password)
}

async function createThreePeople(entities: ScopeEntities) {
  const visible = await createPerson(ctx, adminCookie, base, {
    firstName: 'Visible',
    organizationalUnitId: entities.units.childId,
  })
  const wrongOrg = await createPerson(ctx, adminCookie, base, {
    firstName: 'Otra unidad',
    organizationalUnitId: entities.units.otherId,
  })
  const wrongBuilding = await createPerson(ctx, adminCookie, base, {
    firstName: 'Otro edificio',
    organizationalUnitId: entities.units.childId,
    buildingId: entities.north.buildingId,
    baseFloorId: entities.north.floorId,
  })
  return { visible, wrongOrg, wrongBuilding }
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-personnel-scope-combined-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('exige cumplir edificio y unidad cuando ambos están en el alcance', async () => {
  const entities = await createScopeEntities('listado')
  const people = await createThreePeople(entities)
  const cookie = await createScopedCookie({
    name: 'Consulta combinada',
    email: 'combined-scope@example.com',
    password: 'contraseña-comb-1',
    capabilities: ['personnel.view', 'tickets.view'],
    entries: [
      { kind: 'location', id: base.buildingId },
      { kind: 'organizational', id: entities.units.parentId },
    ],
  })
  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?pageSize=100',
    headers: cookieHeaders(cookie),
  })
  const ids = list
    .json<{ items: Array<{ id: string }> }>()
    .items.map((item) => item.id)
  expect(ids).toContain(people.visible)
  expect(ids).not.toContain(people.wrongOrg)
  expect(ids).not.toContain(people.wrongBuilding)
  for (const hidden of [people.wrongOrg, people.wrongBuilding]) {
    const detail = await ctx.app.inject({
      method: 'GET',
      url: `/api/personnel/${hidden}`,
      headers: cookieHeaders(cookie),
    })
    expect(detail.statusCode).toBe(404)
  }
})

it('aplica la intersección al alcance de tiquets de persona', async () => {
  const entities = await createScopeEntities('tiquets')
  const people = await createThreePeople(entities)
  const creatorRole = await createRole(ctx, adminCookie, 'Solicita global', [
    'tickets.create',
    'tickets.view',
  ])
  const creatorId = await createUser(ctx, adminCookie, {
    email: 'ticket-creator@example.com',
    fullName: 'Creador',
    password: 'contraseña-crea-1',
    roleId: creatorRole,
    hasGlobalScope: true,
  })
  expect(creatorId).toBeTruthy()
  const creatorCookie = await login(
    ctx,
    'ticket-creator@example.com',
    'contraseña-crea-1',
  )
  const ticketIds: string[] = []
  for (const personId of [
    people.visible,
    people.wrongOrg,
    people.wrongBuilding,
  ]) {
    const response = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/personnel/${personId}`,
      headers: cookieHeaders(creatorCookie),
      payload: { position: 'Cambio alcance' },
    })
    assertStatus(response, 202, 'create scope ticket')
    ticketIds.push(response.json<{ ticket: { id: string } }>().ticket.id)
  }
  const cookie = await createScopedCookie({
    name: 'Consulta tiquets',
    email: 'tickets-combined@example.com',
    password: 'contraseña-tiq-1',
    capabilities: ['tickets.view'],
    entries: [
      { kind: 'location', id: base.buildingId },
      { kind: 'organizational', id: entities.units.parentId },
    ],
  })
  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets?pageSize=100',
    headers: cookieHeaders(cookie),
  })
  const ids = list
    .json<{ items: Array<{ id: string }> }>()
    .items.map((item) => item.id)
  expect(ids).toContain(ticketIds[0])
  expect(ids).not.toContain(ticketIds[1])
  expect(ids).not.toContain(ticketIds[2])
})
