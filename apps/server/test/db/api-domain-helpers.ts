import type { TestContext } from './helpers.js'
import { assertStatus, cookieHeaders } from './api-helpers.js'

async function postId(
  ctx: TestContext,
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

type LocationBase = {
  buildingTypeId: string
  floorTypeId: string
  areaTypeId: string
  buildingId: string
  floorId: string
  plainNodeId: string
}

async function createLocationBase(
  ctx: TestContext,
  cookie: string,
): Promise<LocationBase> {
  const buildingTypeId = await postId(ctx, cookie, '/api/location-node-types', {
    semanticKind: 'building',
    name: 'Edificio',
  })
  const floorTypeId = await postId(ctx, cookie, '/api/location-node-types', {
    semanticKind: 'floor',
    name: 'Piso',
  })
  const areaTypeId = await postId(ctx, cookie, '/api/location-node-types', {
    semanticKind: 'other_area',
    name: 'Área',
  })
  const buildingId = await postId(ctx, cookie, '/api/location-nodes', {
    nodeTypeId: buildingTypeId,
    name: 'Edificio Central',
    hasAccessControl: true,
  })
  const floorId = await postId(ctx, cookie, '/api/location-nodes', {
    nodeTypeId: floorTypeId,
    name: 'Piso 1',
    parentId: buildingId,
    hasAccessControl: true,
  })
  const plainNodeId = await postId(ctx, cookie, '/api/location-nodes', {
    nodeTypeId: areaTypeId,
    name: 'Área sin control',
    parentId: buildingId,
    hasAccessControl: false,
  })
  return {
    buildingTypeId,
    floorTypeId,
    areaTypeId,
    buildingId,
    floorId,
    plainNodeId,
  }
}

type CatalogBase = {
  orgTypeId: string
  orgUnitId: string
  mediaTypeId: string
  templateId: string
}

async function createCatalogBase(
  ctx: TestContext,
  cookie: string,
  location: LocationBase,
): Promise<CatalogBase> {
  const orgTypeId = await postId(
    ctx,
    cookie,
    '/api/organizational-unit-types',
    {
      name: 'Dependencia',
    },
  )
  const orgUnitId = await postId(ctx, cookie, '/api/organizational-units', {
    unitTypeId: orgTypeId,
    name: 'Dirección General',
  })
  const mediaTypeId = await postId(ctx, cookie, '/api/media-types', {
    name: 'Tarjeta RFID',
    accessNodeIds: [location.buildingId, location.floorId],
  })
  const templateId = await postId(ctx, cookie, '/api/document-templates', {
    name: 'Responsiva general',
    content: 'El empleado {nombre} recibe el medio {folio}.',
  })
  return { orgTypeId, orgUnitId, mediaTypeId, templateId }
}

export type BaseStructure = LocationBase & CatalogBase

export async function createBaseStructure(
  ctx: TestContext,
  cookie: string,
): Promise<BaseStructure> {
  const location = await createLocationBase(ctx, cookie)
  const catalogs = await createCatalogBase(ctx, cookie, location)
  return { ...location, ...catalogs }
}

export function personPayload(
  base: BaseStructure,
  overrides: Record<string, unknown> = {},
) {
  return {
    firstName: 'Ana',
    lastName: 'Pérez',
    organizationalUnitId: base.orgUnitId,
    areaTeam: 'Seguridad',
    position: 'Guardia',
    buildingNodeId: base.buildingId,
    baseFloorNodeId: base.floorId,
    scheduleStartTime: '08:00',
    scheduleEndTime: '17:00',
    scheduleDays: [1, 2, 3, 4, 5],
    ...overrides,
  }
}

export async function createPerson(
  ctx: TestContext,
  cookie: string,
  base: BaseStructure,
  overrides: Record<string, unknown> = {},
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(cookie),
    payload: personPayload(base, overrides),
  })
  assertStatus(response, 201, 'create personnel')
  return response.json<{ id: string }>().id
}

type MediaInput = {
  identifier: string
  mediaTypeId?: string
}

export async function createMedia(
  ctx: TestContext,
  cookie: string,
  base: BaseStructure,
  input: MediaInput,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/access-media',
    headers: cookieHeaders(cookie),
    payload: {
      mediaTypeId: input.mediaTypeId ?? base.mediaTypeId,
      identifier: input.identifier,
    },
  })
  assertStatus(response, 201, 'create media')
  return response.json<{ id: string }>().id
}

export async function setPersonAccess(
  ctx: TestContext,
  cookie: string,
  personId: string,
  accessNodeIds: string[],
): Promise<void> {
  const response = await ctx.app.inject({
    method: 'PUT',
    url: `/api/personnel/${personId}/access`,
    headers: cookieHeaders(cookie),
    payload: { accessNodeIds },
  })
  assertStatus(response, 200, 'set person access')
}

export async function assignMedia(
  ctx: TestContext,
  cookie: string,
  mediaId: string,
  personId: string,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${mediaId}/assignments`,
    headers: cookieHeaders(cookie),
    payload: { personId },
  })
  assertStatus(response, 201, 'assign media')
  return response.json<{ id: string }>().id
}

export const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

export const TINY_PDF_BASE64 = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n',
).toString('base64')

export async function uploadResponsiva(
  ctx: TestContext,
  cookie: string,
  assignmentId: string,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: `/api/assignments/${assignmentId}/responsivas/uploaded`,
    headers: cookieHeaders(cookie),
    payload: {
      fileName: 'responsiva.pdf',
      contentBase64: TINY_PDF_BASE64,
    },
  })
  assertStatus(response, 201, 'upload responsiva')
  return response.json<{ id: string }>().id
}
