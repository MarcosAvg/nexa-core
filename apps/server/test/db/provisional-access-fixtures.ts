import { assertStatus, cookieHeaders } from './api-helpers.js'
import type { TestContext } from './helpers.js'

export async function configureReferenceMediaTypes(
  ctx: TestContext,
  cookie: string,
  buildingId: string,
  mediaTypeIds: string[],
): Promise<void> {
  const response = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/buildings/${buildingId}`,
    headers: cookieHeaders(cookie),
    payload: { referenceMediaTypeIds: mediaTypeIds },
  })
  assertStatus(response, 200, 'configure reference media types')
}

export async function createMediaTypeForBuilding(
  ctx: TestContext,
  cookie: string,
  buildingId: string,
  input: { name: string } & Record<string, unknown>,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(cookie),
    payload: {
      buildingIds: [buildingId],
      requiresResponsiva: false,
      requiresProgramming: false,
      ...input,
    },
  })
  assertStatus(response, 201, 'create media type')
  return response.json<{ id: string }>().id
}

export async function defaultReasonId(
  ctx: TestContext,
  cookie: string,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/provisional-access/reasons',
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, 'list reasons')
  return response.json<{ items: Array<{ id: string }> }>().items[0]!.id
}

export async function createReason(
  ctx: TestContext,
  cookie: string,
  name: string,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/provisional-access/reasons',
    headers: cookieHeaders(cookie),
    payload: { name },
  })
  assertStatus(response, 201, 'create reason')
  return response.json<{ id: string }>().id
}

export async function createEntry(
  ctx: TestContext,
  cookie: string,
  payload: {
    personId?: string
    external?: {
      firstName: string
      lastName: string
      employeeNumber?: string | null
      organizationalUnitId: string
    }
    buildingId: string
    floorId: string
    reasonId: string
    comments?: string | null
  },
) {
  return ctx.app.inject({
    method: 'POST',
    url: '/api/provisional-access/entries',
    headers: cookieHeaders(cookie),
    payload,
  })
}

export async function createExternalEntry(
  ctx: TestContext,
  cookie: string,
  payload: {
    buildingId: string
    floorId: string
    reasonId: string
    organizationalUnitId: string
    firstName?: string
    lastName?: string
    employeeNumber?: string | null
  },
) {
  return createEntry(ctx, cookie, {
    external: {
      firstName: payload.firstName ?? 'Visitante',
      lastName: payload.lastName ?? 'Externo',
      employeeNumber: payload.employeeNumber ?? 'EXT-1',
      organizationalUnitId: payload.organizationalUnitId,
    },
    buildingId: payload.buildingId,
    floorId: payload.floorId,
    reasonId: payload.reasonId,
  })
}

export async function createPass(
  ctx: TestContext,
  cookie: string,
  payload: { personId: string; mediaTypeId: string; reasonId: string },
) {
  return ctx.app.inject({
    method: 'POST',
    url: '/api/provisional-access/passes',
    headers: cookieHeaders(cookie),
    payload,
  })
}

export async function listPersonPasses(
  ctx: TestContext,
  cookie: string,
  personId: string,
): Promise<Array<{ id: string; token: string }>> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/provisional-access/passes/person/${personId}`,
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, 'list person passes')
  return response.json<{ items: Array<{ id: string; token: string }> }>().items
}

export async function scanPass(
  ctx: TestContext,
  cookie: string,
  payload: { token: string; buildingId: string; floorId: string },
) {
  return ctx.app.inject({
    method: 'POST',
    url: '/api/provisional-access/passes/scan',
    headers: cookieHeaders(cookie),
    payload,
  })
}

export async function createBuildingWithFloor(
  ctx: TestContext,
  cookie: string,
  name: string,
): Promise<{ buildingId: string; floorId: string }> {
  const building = await ctx.app.inject({
    method: 'POST',
    url: '/api/buildings',
    headers: cookieHeaders(cookie),
    payload: { name },
  })
  assertStatus(building, 201, 'create building')
  const buildingId = building.json<{ id: string }>().id
  const floor = await ctx.app.inject({
    method: 'POST',
    url: '/api/floors',
    headers: cookieHeaders(cookie),
    payload: { buildingId, name: 'Piso 1' },
  })
  assertStatus(floor, 201, 'create floor')
  return { buildingId, floorId: floor.json<{ id: string }>().id }
}

export async function createOrgUnit(
  ctx: TestContext,
  cookie: string,
  name: string,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/organizational-units',
    headers: cookieHeaders(cookie),
    payload: { name },
  })
  assertStatus(response, 201, 'create org unit')
  return response.json<{ id: string }>().id
}

export async function createMediaForType(
  ctx: TestContext,
  cookie: string,
  mediaTypeId: string,
  identifier: string,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/access-media',
    headers: cookieHeaders(cookie),
    payload: { mediaTypeId, identifier },
  })
  assertStatus(response, 201, 'create media')
  return response.json<{ id: string }>().id
}

export async function postNoBody(
  ctx: TestContext,
  cookie: string,
  url: string,
): Promise<void> {
  const response = await ctx.app.inject({
    method: 'POST',
    url,
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, `POST ${url}`)
}
