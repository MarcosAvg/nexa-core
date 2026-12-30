import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createRole,
  createScopedUser,
  createUser,
  login,
  setupAdmin,
} from './api-helpers.js'
import {
  createBaseStructure,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let adminCookie: string
let base: BaseStructure

async function postId(
  cookie: string,
  url: string,
  payload: Record<string, unknown>,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url,
    headers: cookieHeaders(cookie),
    payload,
  })
  assertStatus(response, 201, `POST ${url}`)
  return response.json<{ id: string }>().id
}

async function reorder(
  cookie: string,
  url: string,
  ids: string[],
): Promise<{ statusCode: number; body: string }> {
  return ctx.app.inject({
    method: 'PATCH',
    url,
    headers: cookieHeaders(cookie),
    payload: { ids },
  })
}

async function listIds(cookie: string, url: string): Promise<string[]> {
  const response = await ctx.app.inject({
    method: 'GET',
    url,
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, `GET ${url}`)
  return response
    .json<{ items: Array<{ id: string }> }>()
    .items.map((i) => i.id)
}

async function userWithCookie(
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
    fullName: 'Usuario de catálogos',
    password: 'contraseña-catálogos-1',
    roleId,
  })
  return login(ctx, email, 'contraseña-catálogos-1')
}

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
})

it('reordena edificios, rechaza órdenes inválidos y audita el cambio', async () => {
  const secondBuilding = await postId(adminCookie, '/api/buildings', {
    name: 'Edificio Sur',
  })
  const buildingOrder = [secondBuilding, base.buildingId]
  assertStatus(
    await reorder(adminCookie, '/api/buildings/order', buildingOrder),
    204,
    'reorder buildings',
  )
  expect(await listIds(adminCookie, '/api/buildings')).toEqual(buildingOrder)
  expect(
    (await reorder(adminCookie, '/api/buildings/order', [secondBuilding]))
      .statusCode,
  ).toBe(422)
  expect(
    (
      await reorder(adminCookie, '/api/buildings/order', [
        secondBuilding,
        secondBuilding,
      ])
    ).statusCode,
  ).toBe(400)
  const audit = await ctx.db.execute(sql`
    select count(*)::int as count
    from public.audit_events
    where action = 'reordered' and entity_type = 'building'
  `)
  expect((audit.rows[0] as { count: number }).count).toBeGreaterThanOrEqual(2)
  const reader = await userWithCookie('structure-reader@example.com', [
    'structure.view',
  ])
  const forbidden = await reorder(reader, '/api/buildings/order', buildingOrder)
  expect(forbidden.statusCode).toBe(403)
})

it('reordena pisos y accesos especiales dentro de su edificio', async () => {
  const secondFloor = await postId(adminCookie, '/api/floors', {
    buildingId: base.buildingId,
    name: 'Piso 2',
  })
  const secondSpecial = await postId(adminCookie, '/api/special-accesses', {
    buildingId: base.buildingId,
    name: 'Azotea',
  })
  const floorOrder = [secondFloor, base.floorId]
  assertStatus(
    await reorder(adminCookie, '/api/floors/order', floorOrder),
    204,
    'reorder floors',
  )
  const specialOrder = [secondSpecial, base.specialAccessId]
  assertStatus(
    await reorder(adminCookie, '/api/special-accesses/order', specialOrder),
    204,
    'reorder special accesses',
  )
  const buildings = await ctx.app.inject({
    method: 'GET',
    url: '/api/buildings',
    headers: cookieHeaders(adminCookie),
  })
  const central = buildings
    .json<{
      items: Array<{
        id: string
        floors: Array<{ id: string }>
        specialAccesses: Array<{ id: string }>
      }>
    }>()
    .items.find((item) => item.id === base.buildingId)
  expect(central?.floors.map((floor) => floor.id)).toEqual(floorOrder)
  expect(central?.specialAccesses.map((item) => item.id)).toEqual(specialOrder)
  const crossBuilding = await reorder(adminCookie, '/api/floors/order', [
    secondFloor,
    base.specialAccessId,
  ])
  expect(crossBuilding.statusCode).toBe(422)
})

it('reordena unidades organizacionales entre hermanas y respeta alcance', async () => {
  const first = await postId(adminCookie, '/api/organizational-units', {
    name: 'Unidad Alfa',
    parentId: base.orgUnitId,
  })
  const second = await postId(adminCookie, '/api/organizational-units', {
    name: 'Unidad Beta',
    parentId: base.orgUnitId,
  })
  const siblingOrder = [second, first]
  assertStatus(
    await reorder(adminCookie, '/api/organizational-units/order', siblingOrder),
    204,
    'reorder org units',
  )
  const units = await ctx.app.inject({
    method: 'GET',
    url: '/api/organizational-units',
    headers: cookieHeaders(adminCookie),
  })
  const items = units.json<{
    items: Array<{ id: string; parentId: string | null; sortOrder: number }>
  }>().items
  expect(
    items
      .filter((unit) => unit.parentId === base.orgUnitId)
      .map((unit) => unit.id),
  ).toEqual(siblingOrder)

  const mixed = await reorder(adminCookie, '/api/organizational-units/order', [
    second,
    base.orgUnitId,
  ])
  expect(mixed.statusCode).toBe(422)

  const scoped = await createScopedUser(ctx, adminCookie, {
    email: 'org-scope-manager@example.com',
    password: 'contraseña-alcance-1',
    roleName: 'Gestor de estructura',
    capabilities: ['structure.view', 'structure.manage'],
    scopeEntries: [{ kind: 'organizational', id: base.orgUnitId }],
  })
  assertStatus(
    await reorder(
      scoped.cookie,
      '/api/organizational-units/order',
      siblingOrder,
    ),
    204,
    'scoped org unit reorder',
  )
  const rootForbidden = await reorder(
    scoped.cookie,
    '/api/organizational-units/order',
    [base.orgUnitId],
  )
  expect(rootForbidden.statusCode).toBe(403)
})

it('reordena horarios, tipos de medio y plantillas con capacidad de catálogos', async () => {
  const secondSchedule = await postId(adminCookie, '/api/schedules', {
    name: 'Fines de semana',
    days: [6, 7],
  })
  const secondType = await postId(adminCookie, '/api/media-types', {
    name: 'Credencial provisional',
    buildingIds: [],
  })
  const secondTemplate = await postId(adminCookie, '/api/document-templates', {
    name: 'Responsiva de reemplazo',
    content: 'Texto alterno {nombre}.',
  })

  const scheduleOrder = [secondSchedule, base.scheduleId]
  assertStatus(
    await reorder(adminCookie, '/api/schedules/order', scheduleOrder),
    204,
    'reorder schedules',
  )
  expect(await listIds(adminCookie, '/api/schedules')).toEqual(scheduleOrder)

  const typeOrder = [secondType, base.mediaTypeId]
  assertStatus(
    await reorder(adminCookie, '/api/media-types/order', typeOrder),
    204,
    'reorder media types',
  )
  expect(await listIds(adminCookie, '/api/media-types')).toEqual(typeOrder)

  const templateOrder = [secondTemplate, base.templateId]
  assertStatus(
    await reorder(adminCookie, '/api/document-templates/order', templateOrder),
    204,
    'reorder templates',
  )
  expect(await listIds(adminCookie, '/api/document-templates')).toEqual(
    templateOrder,
  )

  const viewer = await userWithCookie('catalogs-viewer@example.com', [
    'catalogs.view',
  ])
  expect(
    (await reorder(viewer, '/api/schedules/order', scheduleOrder)).statusCode,
  ).toBe(403)
  expect(
    (await reorder(viewer, '/api/media-types/order', typeOrder)).statusCode,
  ).toBe(403)
  expect(
    (await reorder(viewer, '/api/document-templates/order', templateOrder))
      .statusCode,
  ).toBe(403)
  expect(
    (await reorder(adminCookie, '/api/schedules/order', [secondSchedule]))
      .statusCode,
  ).toBe(422)
})
