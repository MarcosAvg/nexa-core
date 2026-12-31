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
  assignMedia,
  createBaseStructure,
  createMedia,
  createPerson,
  uploadResponsiva,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let personId: string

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

async function createType(name: string): Promise<string> {
  return postId('/api/media-types', {
    name,
    buildingIds: [base.buildingId],
  })
}

type PendingEntry = {
  assignmentId: string
  mediaId: string
  identifier: string | null
  origin: string
  assignedAt: string
  programmedAt: string | null
  requiresProgramming: boolean
  requiresResponsiva: boolean
}

type PendingPerson = {
  personId: string
  personName: string
  pendingCount: number
  deliveries: PendingEntry[]
}

async function pending(
  query: Record<string, string>,
  cookie = adminCookie,
): Promise<{ items: PendingPerson[]; total: number }> {
  const params = new URLSearchParams(query)
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/pending-deliveries?${params.toString()}`,
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, 'pending deliveries')
  return response.json<{ items: PendingPerson[]; total: number }>()
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-pending-deliveries-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  personId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Ana',
    lastName: 'Pendiente',
  })
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('agrupa por persona los medios pendientes y expone sus datos', async () => {
  const typeId = await createType('Tipo cola entrega')
  const firstMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'PEND-A1',
    mediaTypeId: typeId,
  })
  const secondMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'PEND-A2',
    mediaTypeId: typeId,
  })
  const firstAssignmentId = await assignMedia(
    ctx,
    adminCookie,
    firstMediaId,
    personId,
  )
  await assignMedia(ctx, adminCookie, secondMediaId, personId)

  const listed = await pending({ mediaTypeId: typeId })
  expect(listed.total).toBe(1)
  expect(listed.items[0]).toMatchObject({
    personId,
    personName: 'Ana Pendiente',
    employeeNumber: null,
    unitName: 'Dirección General',
    position: 'Guardia',
    areaTeam: 'Seguridad',
    email: 'ana@example.com',
    buildingName: 'Edificio Central',
    floorName: 'Piso 1',
    scheduleStartTime: '08:00',
    scheduleEndTime: '17:00',
    pendingCount: 2,
  })
  expect(listed.items[0]?.deliveries).toHaveLength(2)
  expect(listed.items[0]?.deliveries[0]).toMatchObject({
    origin: 'assignment',
    programmedAt: null,
    requiresResponsiva: true,
  })

  await uploadResponsiva(ctx, adminCookie, firstAssignmentId)
  const afterDelivery = await pending({ mediaTypeId: typeId })
  expect(afterDelivery.total).toBe(1)
  expect(afterDelivery.items[0]?.pendingCount).toBe(1)
  expect(
    afterDelivery.items[0]?.deliveries.map((item) => item.mediaId),
  ).toEqual([secondMediaId])
})

async function setupOriginScenario(prefix: string): Promise<{
  typeId: string
  replacementMediaId: string
  directMediaId: string
}> {
  const typeId = await createType(`Tipo cola origen ${prefix}`)
  const oldMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: `OLD-ALPHA-${prefix}`,
    mediaTypeId: typeId,
  })
  const replacementMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: `REPLACED-BRAVO-${prefix}`,
    mediaTypeId: typeId,
  })
  await assignMedia(ctx, adminCookie, oldMediaId, personId)
  const replaced = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/replace-media`,
    headers: cookieHeaders(adminCookie),
    payload: {
      oldMediaId,
      replacementMediaId,
      oldMediaAction: 'return',
    },
  })
  assertStatus(replaced, 201, 'direct replacement')
  const directMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: `DIRECT-CHARLIE-${prefix}`,
    mediaTypeId: typeId,
  })
  await assignMedia(ctx, adminCookie, directMediaId, personId)
  return { typeId, replacementMediaId, directMediaId }
}

it('distingue reposición de asignación en la cola por persona', async () => {
  const { typeId, replacementMediaId, directMediaId } =
    await setupOriginScenario('A')
  const all = await pending({ mediaTypeId: typeId })
  expect(all.total).toBe(1)
  expect(all.items[0]?.pendingCount).toBe(2)
  const deliveries = all.items[0]?.deliveries ?? []
  expect(
    deliveries.find((item) => item.mediaId === replacementMediaId)?.origin,
  ).toBe('replacement')
  expect(
    deliveries.find((item) => item.mediaId === directMediaId)?.origin,
  ).toBe('assignment')
  expect(deliveries.map((item) => item.identifier)).not.toContain('OLD-ALPHA-A')

  const history = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${replacementMediaId}/assignments`,
    headers: cookieHeaders(adminCookie),
  })
  const historyItems = history.json<{
    items: Array<{ origin: string }>
  }>().items
  expect(historyItems[0]?.origin).toBe('replacement')
})

it('filtra personas pendientes por origen y folio', async () => {
  const { typeId, replacementMediaId, directMediaId } =
    await setupOriginScenario('B')
  const replacements = await pending({
    mediaTypeId: typeId,
    origin: 'replacement',
  })
  expect(replacements.items[0]?.pendingCount).toBe(1)
  expect(replacements.items[0]?.deliveries[0]?.mediaId).toBe(replacementMediaId)
  const byFolio = await pending({
    mediaTypeId: typeId,
    search: 'DIRECT-CHARLIE-B',
  })
  expect(byFolio.total).toBe(1)
  expect(byFolio.items[0]?.deliveries.map((item) => item.mediaId)).toEqual([
    directMediaId,
  ])
})

it('marca como reposición una falla resuelta con reemplazo', async () => {
  const typeId = await createType('Tipo cola falla')
  const oldMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'FAIL-OLD',
    mediaTypeId: typeId,
  })
  const replacementMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'FAIL-NEW',
    mediaTypeId: typeId,
  })
  await assignMedia(ctx, adminCookie, oldMediaId, personId)
  const created = await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${oldMediaId}/failure-report`,
    headers: cookieHeaders(adminCookie),
    payload: { description: 'No abre' },
  })
  assertStatus(created, 202, 'create failure report')
  const ticketId = created.json<{ ticket: { id: string } }>().ticket.id
  await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/start`,
    headers: cookieHeaders(adminCookie),
  })
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: {
      outcome: 'replaced',
      replacementMediaId,
      oldMediaAction: 'return',
    },
  })
  assertStatus(resolved, 200, 'resolve failure replacement')

  const list = await pending({ mediaTypeId: typeId })
  expect(list.total).toBe(1)
  expect(list.items[0]?.deliveries[0]).toMatchObject({
    mediaId: replacementMediaId,
    origin: 'replacement',
  })
})

it('permite consultar con personal, medios o tiquets y respeta alcance', async () => {
  const typeId = await createType('Tipo cola alcance')
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'SCOPE-PENDING',
    mediaTypeId: typeId,
  })
  await assignMedia(ctx, adminCookie, mediaId, personId)

  const noView = await createScopedUser(ctx, adminCookie, {
    email: 'pending-no-view@example.com',
    password: 'contraseña-pending-1',
    roleName: 'Sin vista pendientes',
    capabilities: ['personnel.manage'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  const denied = await ctx.app.inject({
    method: 'GET',
    url: `/api/pending-deliveries?mediaTypeId=${typeId}`,
    headers: cookieHeaders(noView.cookie),
  })
  expect(denied.statusCode).toBe(403)

  const otherBuildingId = await postId('/api/buildings', {
    name: 'Edificio fuera cola',
  })
  const scoped = await createScopedUser(ctx, adminCookie, {
    email: 'pending-scoped@example.com',
    password: 'contraseña-pending-2',
    roleName: 'Consulta otra cola',
    capabilities: ['personnel.view'],
    scopeEntries: [{ kind: 'location', id: otherBuildingId }],
  })
  const outside = await pending({ mediaTypeId: typeId }, scoped.cookie)
  expect(outside.total).toBe(0)

  for (const capability of ['personnel.view', 'media.view', 'tickets.view']) {
    const user = await createScopedUser(ctx, adminCookie, {
      email: `pending-${capability.replace('.', '-')}@example.com`,
      password: `contraseña-${capability.replace('.', '-')}`,
      roleName: `Consulta ${capability}`,
      capabilities: [capability],
      scopeEntries: [{ kind: 'location', id: base.buildingId }],
    })
    const listed = await pending({ mediaTypeId: typeId }, user.cookie)
    expect(listed.total).toBe(1)
  }
})
