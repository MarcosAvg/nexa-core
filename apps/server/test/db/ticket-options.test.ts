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
let mediaId: string
let otherBuildingId: string
let otherUnitId: string
let otherPersonId: string
let otherMediaId: string
let requester: Awaited<ReturnType<typeof createScopedUser>>
let attendee: Awaited<ReturnType<typeof createScopedUser>>
let outOfScopeAttendee: Awaited<ReturnType<typeof createScopedUser>>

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

async function createOtherScope(): Promise<void> {
  otherBuildingId = await postId(adminCookie, '/api/buildings', {
    name: 'Edificio Otro',
  })
  otherUnitId = await postId(adminCookie, '/api/organizational-units', {
    name: 'Unidad Otro',
  })
}

async function seedOtherTicketsData(): Promise<void> {
  await createOtherScope()
  const otherBase: BaseStructure = {
    ...base,
    buildingId: otherBuildingId,
    floorId: base.floorId,
    orgUnitId: otherUnitId,
  }
  const otherFloorId = await postId(adminCookie, '/api/floors', {
    buildingId: otherBuildingId,
    name: 'Piso Otro',
  })
  otherBase.floorId = otherFloorId
  otherPersonId = await createPerson(ctx, adminCookie, otherBase, {
    firstName: 'Bruno',
    lastName: 'Fuera',
  })
  const otherTypeId = await postId(adminCookie, '/api/media-types', {
    name: 'Tipo fuera',
    buildingIds: [otherBuildingId],
  })
  otherMediaId = await createMedia(ctx, adminCookie, otherBase, {
    identifier: 'MED-OTHER',
    mediaTypeId: otherTypeId,
  })
}

async function seedTicketUsers(): Promise<void> {
  const scopeEntries = [
    { kind: 'location' as const, id: base.buildingId },
    { kind: 'organizational' as const, id: base.orgUnitId },
  ]
  requester = await createScopedUser(ctx, adminCookie, {
    email: 'ticket-options-requester@example.com',
    password: 'contraseña-options-1',
    fullName: 'Solicitante opciones',
    roleName: 'Solicitante opciones',
    capabilities: ['tickets.create', 'tickets.view'],
    scopeEntries,
  })
  attendee = await createScopedUser(ctx, adminCookie, {
    email: 'ticket-options-attendee@example.com',
    password: 'contraseña-options-2',
    roleName: 'Atiende opciones',
    capabilities: ['tickets.view', 'tickets.attend', 'personnel.manage'],
    scopeEntries,
  })
  outOfScopeAttendee = await createScopedUser(ctx, adminCookie, {
    email: 'ticket-options-outside@example.com',
    password: 'contraseña-options-3',
    roleName: 'Atiende fuera',
    capabilities: ['tickets.view', 'tickets.attend', 'personnel.manage'],
    scopeEntries: [
      { kind: 'location', id: otherBuildingId },
      { kind: 'organizational', id: otherUnitId },
    ],
  })
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-ticket-options-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  personId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Ana',
    lastName: 'Pérez',
  })
  mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-OPT',
  })
  await seedOtherTicketsData()
  await seedTicketUsers()
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('entrega opciones de tiquet con alcance solo con capacidad de tiquets', async () => {
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets/options',
    headers: cookieHeaders(requester.cookie),
  })
  assertStatus(response, 200, 'ticket options')
  const options = response.json<{
    people: Array<{ id: string }>
    media: Array<{ id: string }>
    locationNodes: Array<{ id: string }>
    organizationalUnits: Array<{ id: string }>
  }>()
  expect(options.people.map((item) => item.id)).toContain(personId)
  expect(options.people.map((item) => item.id)).not.toContain(otherPersonId)
  expect(options.media.map((item) => item.id)).toContain(mediaId)
  expect(options.media.map((item) => item.id)).not.toContain(otherMediaId)
  expect(options.locationNodes.map((item) => item.id)).toContain(
    base.buildingId,
  )
  expect(options.locationNodes.map((item) => item.id)).not.toContain(
    otherBuildingId,
  )
  expect(options.organizationalUnits.map((item) => item.id)).toContain(
    base.orgUnitId,
  )
  expect(options.organizationalUnits.map((item) => item.id)).not.toContain(
    otherUnitId,
  )

  const attendResponse = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets/options',
    headers: cookieHeaders(attendee.cookie),
  })
  expect(attendResponse.statusCode).toBe(200)

  const viewOnly = await createScopedUser(ctx, adminCookie, {
    email: 'ticket-options-view@example.com',
    password: 'contraseña-options-4',
    roleName: 'Solo consulta tiquets',
    capabilities: ['tickets.view'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  const denied = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets/options',
    headers: cookieHeaders(viewOnly.cookie),
  })
  expect(denied.statusCode).toBe(403)
})

it('incluye nombres de solicitante y destino en el tiquet', async () => {
  const personTicket = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(requester.cookie),
    payload: {},
  })
  assertStatus(personTicket, 202, 'create person ticket')
  const personDto = personTicket.json<{
    ticket: { requesterName: string; targetName: string | null }
  }>().ticket
  expect(personDto.requesterName).toBe('Solicitante opciones')
  expect(personDto.targetName).toBe('Ana Pérez')

  const mediaTicket = await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${mediaId}/failure-report`,
    headers: cookieHeaders(requester.cookie),
    payload: {},
  })
  assertStatus(mediaTicket, 202, 'create media ticket')
  expect(
    mediaTicket.json<{ ticket: { targetName: string | null } }>().ticket
      .targetName,
  ).toBe('MED-OPT')

  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(list, 200, 'list tickets')
  const items = list.json<{
    items: Array<{ requesterName: string; targetName: string | null }>
  }>().items
  expect(items.some((item) => item.targetName === 'Ana Pérez')).toBe(true)
})

it('resuelve el contexto de un tiquet de modificación sin personal.view', async () => {
  const created = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(requester.cookie),
    payload: {},
  })
  assertStatus(created, 202, 'create modification ticket')
  const ticketId = created.json<{ ticket: { id: string } }>().ticket.id

  const allowed = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticketId}/resolve-context`,
    headers: cookieHeaders(attendee.cookie),
  })
  assertStatus(allowed, 200, 'resolve context')
  const context = allowed.json<{
    person: { id: string; firstName: string } | null
  }>()
  expect(context.person?.id).toBe(personId)
  expect(context.person?.firstName).toBe('Ana')

  const viewOnly = await createScopedUser(ctx, adminCookie, {
    email: 'ticket-context-view@example.com',
    password: 'contraseña-options-5',
    roleName: 'Consulta contexto',
    capabilities: ['tickets.view'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  const forbidden = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticketId}/resolve-context`,
    headers: cookieHeaders(viewOnly.cookie),
  })
  expect(forbidden.statusCode).toBe(403)

  const outside = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticketId}/resolve-context`,
    headers: cookieHeaders(outOfScopeAttendee.cookie),
  })
  expect(outside.statusCode).toBe(404)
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
    }>
  }>().items
  expect(items.map((item) => item.id)).toContain(availableMediaId)
  expect(items.map((item) => item.id)).not.toContain(assignedMediaId)
  expect(items.every((item) => item.mediaTypeId === base.mediaTypeId)).toBe(
    true,
  )
  expect(items.every((item) => item.status === 'available')).toBe(true)
  expect(
    items.some((item) => item.identifier?.startsWith('A-FILL-') ?? false),
  ).toBe(false)
})

it('protege las opciones de medios por permiso y alcance', async () => {
  const ticketId = await createModificationTicket()
  const viewOnly = await createScopedUser(ctx, adminCookie, {
    email: 'ticket-options-media-view@example.com',
    password: 'contraseña-options-6',
    roleName: 'Solo consulta medios',
    capabilities: ['tickets.view'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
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
