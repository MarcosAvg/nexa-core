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
  personPayload,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

type ScopedScenario = {
  extra: { buildingId: string; floorId: string }
  inScopeId: string
  outScopeId: string
  managerCookie: string
}

let ctx: TestContext
let filesDir: string
let adminCookie: string
let adminId: string
let base: BaseStructure
let scoped: ScopedScenario

async function postBuilding(
  cookie: string,
  payload: Record<string, unknown>,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/buildings',
    headers: cookieHeaders(cookie),
    payload,
  })
  assertStatus(response, 201, 'create building')
  return response.json<{ id: string }>().id
}

async function createExtraBuilding(): Promise<{
  buildingId: string
  floorId: string
}> {
  const buildingId = await postBuilding(adminCookie, {
    name: 'Edificio Norte',
  })
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/floors',
    headers: cookieHeaders(adminCookie),
    payload: { buildingId, name: 'Piso Norte' },
  })
  assertStatus(response, 201, 'create floor')
  const floorId = response.json<{ id: string }>().id
  return { buildingId, floorId }
}

async function createScopedScenario(): Promise<ScopedScenario> {
  const extra = await createExtraBuilding()
  const inScopeId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Dentro',
  })
  const outScopeId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Fuera',
    buildingId: extra.buildingId,
    baseFloorId: extra.floorId,
  })
  const roleId = await createRole(ctx, adminCookie, 'Gestor', [
    'personnel.view',
    'personnel.manage',
    'structure.view',
    'structure.manage',
  ])
  const userId = await createUser(ctx, adminCookie, {
    email: 'manager@example.com',
    fullName: 'Gestora',
    password: 'contraseña-gestora-1',
    roleId,
  })
  const scope = await ctx.app.inject({
    method: 'PUT',
    url: `/api/users/${userId}/scope`,
    headers: cookieHeaders(adminCookie),
    payload: { entries: [{ kind: 'location', id: base.buildingId }] },
  })
  assertStatus(scope, 200, 'set scope')
  const managerCookie = await login(
    ctx,
    'manager@example.com',
    'contraseña-gestora-1',
  )
  return { extra, inScopeId, outScopeId, managerCookie }
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-auth-api-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  const me = await ctx.app.inject({
    method: 'GET',
    url: '/api/auth/me',
    headers: cookieHeaders(adminCookie),
  })
  adminId = me.json<{ user: { id: string } }>().user.id
  base = await createBaseStructure(ctx, adminCookie)
  scoped = await createScopedScenario()
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('crea el rol administrador inicial y protege el último administrador', async () => {
  const me = await ctx.app.inject({
    method: 'GET',
    url: '/api/auth/me',
    headers: cookieHeaders(adminCookie),
  })
  const actor = me.json<{
    user: { roleName: string; capabilities: string[]; hasGlobalScope: boolean }
  }>().user
  expect(actor.roleName).toBe('Administrador')
  expect(actor.capabilities).toContain('users.manage')
  expect(actor.capabilities).toContain('roles.manage')
  expect(actor.hasGlobalScope).toBe(true)

  const selfOff = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/users/${adminId}`,
    headers: cookieHeaders(adminCookie),
    payload: { isActive: false },
  })
  expect(selfOff.statusCode).toBe(409)
  expect(selfOff.json()).toMatchObject({ error: { code: 'self_deactivation' } })

  const roles = await ctx.app.inject({
    method: 'GET',
    url: '/api/roles',
    headers: cookieHeaders(adminCookie),
  })
  const adminRole = roles
    .json<{ items: Array<{ id: string; name: string }> }>()
    .items.find((role) => role.name === 'Administrador')
  expect(adminRole).toBeTruthy()
  const strip = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/roles/${adminRole?.id}`,
    headers: cookieHeaders(adminCookie),
    payload: { capabilityCodes: [] },
  })
  expect(strip.statusCode).toBe(409)
  expect(strip.json()).toMatchObject({
    error: { code: 'last_admin_protected' },
  })
})

it('exige capacidades para administrar roles, usuarios y personal', async () => {
  const roleId = await createRole(ctx, adminCookie, 'Operador', [
    'personnel.view',
    'tickets.create',
    'tickets.view',
  ])
  const operatorId = await createUser(ctx, adminCookie, {
    email: 'operator@example.com',
    fullName: 'Operador Uno',
    password: 'contraseña-operador-1',
    roleId,
  })
  await ctx.app.inject({
    method: 'PUT',
    url: `/api/users/${operatorId}/scope`,
    headers: cookieHeaders(adminCookie),
    payload: { entries: [{ kind: 'location', id: base.buildingId }] },
  })
  const operatorCookie = await login(
    ctx,
    'operator@example.com',
    'contraseña-operador-1',
  )

  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel',
    headers: cookieHeaders(operatorCookie),
  })
  expect(list.statusCode).toBe(200)

  const forbidden = await ctx.app.inject({
    method: 'GET',
    url: '/api/roles',
    headers: cookieHeaders(operatorCookie),
  })
  expect(forbidden.statusCode).toBe(403)

  const requested = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(operatorCookie),
    payload: personPayload(base),
  })
  expect(requested.statusCode).toBe(202)
  expect(requested.json<{ result: string }>().result).toBe('ticket')

  const deleteUsed = await ctx.app.inject({
    method: 'DELETE',
    url: `/api/roles/${roleId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(deleteUsed.statusCode).toBe(409)
  expect(deleteUsed.json()).toMatchObject({ error: { code: 'role_in_use' } })
})

it('oculta personal y nodos fuera del alcance del usuario', async () => {
  const hidden = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${scoped.outScopeId}`,
    headers: cookieHeaders(scoped.managerCookie),
  })
  expect(hidden.statusCode).toBe(404)

  const visible = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${scoped.inScopeId}`,
    headers: cookieHeaders(scoped.managerCookie),
  })
  expect(visible.statusCode).toBe(200)

  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel',
    headers: cookieHeaders(scoped.managerCookie),
  })
  expect(list.json<{ total: number }>().total).toBe(1)

  const nodes = await ctx.app.inject({
    method: 'GET',
    url: '/api/location-nodes',
    headers: cookieHeaders(scoped.managerCookie),
  })
  const nodeIds = nodes
    .json<{ items: Array<{ id: string }> }>()
    .items.map((n) => n.id)
  expect(nodeIds).toContain(base.buildingId)
  expect(nodeIds).not.toContain(scoped.extra.buildingId)
})

it('rechaza crear personal fuera de alcance y permite dentro', async () => {
  const outsideCreate = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(scoped.managerCookie),
    payload: personPayload(base, {
      buildingId: scoped.extra.buildingId,
      baseFloorId: scoped.extra.floorId,
    }),
  })
  expect(outsideCreate.statusCode).toBe(404)

  const insideCreate = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(scoped.managerCookie),
    payload: personPayload(base, { firstName: 'Nueva' }),
  })
  expect(insideCreate.statusCode).toBe(201)
})
