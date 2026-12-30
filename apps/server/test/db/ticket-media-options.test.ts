import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createScopedUser,
  setupAdmin,
} from './api-helpers.js'
import {
  assignMedia,
  createBaseStructure,
  createMedia,
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let personId: string
let requester: Awaited<ReturnType<typeof createScopedUser>>
let attendee: Awaited<ReturnType<typeof createScopedUser>>
let outOfScopeAttendee: Awaited<ReturnType<typeof createScopedUser>>
let otherBuildingId: string
let otherUnitId: string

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

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-ticket-media-options-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  personId = await createPerson(ctx, adminCookie, base)
  otherBuildingId = await postId(adminCookie, '/api/buildings', {
    name: 'Edificio otro medios',
  })
  otherUnitId = await postId(adminCookie, '/api/organizational-units', {
    name: 'Unidad otra medios',
  })
  const baseScope = [
    { kind: 'location' as const, id: base.buildingId },
    { kind: 'organizational' as const, id: base.orgUnitId },
  ]
  const otherScope = [
    { kind: 'location' as const, id: otherBuildingId },
    { kind: 'organizational' as const, id: otherUnitId },
  ]
  requester = await createScopedUser(ctx, adminCookie, {
    email: 'ticket-media-options-requester@example.com',
    password: 'contraseña-media-options-1',
    roleName: 'Solicitante opciones medios',
    capabilities: ['tickets.create', 'tickets.view'],
    scopeEntries: baseScope,
  })
  attendee = await createScopedUser(ctx, adminCookie, {
    email: 'ticket-media-options-attendee@example.com',
    password: 'contraseña-media-options-2',
    roleName: 'Atiende opciones medios',
    capabilities: ['tickets.view', 'tickets.attend', 'personnel.manage'],
    scopeEntries: [{ kind: 'location' as const, id: base.buildingId }],
  })
  outOfScopeAttendee = await createScopedUser(ctx, adminCookie, {
    email: 'ticket-media-options-outside@example.com',
    password: 'contraseña-media-options-3',
    roleName: 'Atiende fuera medios',
    capabilities: ['tickets.view', 'tickets.attend', 'personnel.manage'],
    scopeEntries: otherScope,
  })
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

async function createModificationTicket(): Promise<string> {
  const response = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(requester.cookie),
    payload: { position: 'Supervisor' },
  })
  assertStatus(response, 202, 'create modification ticket')
  return response.json<{ ticket: { id: string } }>().ticket.id
}

it('filtra medios disponibles por tipo sin cortar en los primeros 100', async () => {
  const ticketId = await createModificationTicket()
  const otherTypeId = await postId(adminCookie, '/api/media-types', {
    name: 'Tipo llenado',
    buildingIds: [base.buildingId],
  })
  await ctx.db.execute(sql`
    insert into public.access_media (media_type_id, identifier)
    select cast(${otherTypeId} as uuid),
      'A-FILL-' || lpad(g::text, 3, '0')
    from generate_series(1, 100) as g
  `)
  const assignedMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'A-ASSIGNED',
  })
  await assignMedia(ctx, adminCookie, assignedMediaId, personId)
  const availableMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'ZZ-TARGET',
  })

  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticketId}/media-options?mediaTypeId=${base.mediaTypeId}`,
    headers: cookieHeaders(attendee.cookie),
  })
  assertStatus(response, 200, 'ticket media options')
  const items = response.json<{
    items: Array<{
      id: string
      identifier: string | null
      mediaTypeId: string
      status: string
      typeBuildingIds: string[]
      requiresProgramming: boolean
      requiresResponsiva: boolean
    }>
  }>().items
  expect(items.map((item) => item.id)).toContain(availableMediaId)
  expect(items.map((item) => item.id)).not.toContain(assignedMediaId)
  expect(items.every((item) => item.mediaTypeId === base.mediaTypeId)).toBe(
    true,
  )
  expect(items.every((item) => item.status === 'available')).toBe(true)
  expect(
    items.every((item) => item.typeBuildingIds.includes(base.buildingId)),
  ).toBe(true)
  expect(items.every((item) => typeof item.requiresProgramming)).toBe(true)
  expect(items.every((item) => typeof item.requiresResponsiva)).toBe(true)
  expect(
    items.some((item) => item.identifier?.startsWith('A-FILL-') ?? false),
  ).toBe(false)
})

it('protege las opciones de medios por permiso y alcance', async () => {
  const ticketId = await createModificationTicket()
  const viewOnly = await createScopedUser(ctx, adminCookie, {
    email: 'ticket-media-options-view@example.com',
    password: 'contraseña-media-options-4',
    roleName: 'Solo consulta medios',
    capabilities: ['tickets.view'],
    scopeEntries: [{ kind: 'location' as const, id: base.buildingId }],
  })
  const url = `/api/tickets/${ticketId}/media-options?mediaTypeId=${base.mediaTypeId}`
  const forbidden = await ctx.app.inject({
    method: 'GET',
    url,
    headers: cookieHeaders(viewOnly.cookie),
  })
  expect(forbidden.statusCode).toBe(403)
  const outside = await ctx.app.inject({
    method: 'GET',
    url,
    headers: cookieHeaders(outOfScopeAttendee.cookie),
  })
  expect(outside.statusCode).toBe(404)

  const foreignTypeId = await postId(adminCookie, '/api/media-types', {
    name: 'Tipo fuera opciones',
    buildingIds: [otherBuildingId],
  })
  const outOfScopeType = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticketId}/media-options?mediaTypeId=${foreignTypeId}`,
    headers: cookieHeaders(attendee.cookie),
  })
  expect(outOfScopeType.statusCode).toBe(404)
})

it('incluye el medio objetivo en el contexto de un reporte de falla', async () => {
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'FAIL-CONTEXT',
  })
  const created = await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${mediaId}/failure-report`,
    headers: cookieHeaders(adminCookie),
    payload: { description: 'No abre' },
  })
  assertStatus(created, 202, 'create failure report')
  const ticketId = created.json<{ ticket: { id: string } }>().ticket.id
  const context = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticketId}/resolve-context`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(context, 200, 'failure report resolve context')
  const body = context.json<{
    targetMedia: { id: string; mediaTypeId: string } | null
  }>()
  expect(body.targetMedia?.id).toBe(mediaId)
  expect(body.targetMedia?.mediaTypeId).toBe(base.mediaTypeId)
})
