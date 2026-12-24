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

type PendingItem = {
  assignmentId: string
  mediaId: string
  identifier: string | null
  origin: string
  assignedAt: string
  programmedAt: string | null
  requiresProgramming: boolean
  requiresResponsiva: boolean
}

async function pending(
  query: Record<string, string>,
  cookie = adminCookie,
): Promise<{ items: PendingItem[]; total: number }> {
  const params = new URLSearchParams(query)
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/pending-deliveries?${params.toString()}`,
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, 'pending deliveries')
  return response.json<{ items: PendingItem[]; total: number }>()
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-pending-deliveries-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  personId = await createPerson(ctx, adminCookie, base)
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('lista pendientes con origen asignación y los excluye al entregar', async () => {
  const typeId = await createType('Tipo cola entrega')
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'PEND-A1',
    mediaTypeId: typeId,
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, personId)
  const before = await pending({ mediaTypeId: typeId, search: 'PEND-A1' })
  expect(before.total).toBe(1)
  expect(before.items[0]).toMatchObject({
    mediaId,
    identifier: 'PEND-A1',
    origin: 'assignment',
    programmedAt: null,
    requiresResponsiva: true,
  })

  await uploadResponsiva(ctx, adminCookie, assignmentId)
  const after = await pending({ mediaTypeId: typeId, search: 'PEND-A1' })
  expect(after.total).toBe(0)
})

it('distingue reposición de asignación y filtra por origen', async () => {
  const typeId = await createType('Tipo cola origen')
  const oldMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'REP-OLD',
    mediaTypeId: typeId,
  })
  const replacementMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'REP-NEW',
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
    identifier: 'REP-ASSIGN',
    mediaTypeId: typeId,
  })
  await assignMedia(ctx, adminCookie, directMediaId, personId)

  const all = await pending({ mediaTypeId: typeId })
  expect(all.total).toBe(2)
  expect(
    all.items.find((item) => item.mediaId === replacementMediaId)?.origin,
  ).toBe('replacement')
  expect(all.items.find((item) => item.mediaId === directMediaId)?.origin).toBe(
    'assignment',
  )
  expect(all.items.map((item) => item.identifier)).not.toContain('REP-OLD')

  const replacements = await pending({
    mediaTypeId: typeId,
    origin: 'replacement',
  })
  expect(replacements.total).toBe(1)
  expect(replacements.items[0]?.mediaId).toBe(replacementMediaId)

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
  expect(list.items[0]).toMatchObject({
    mediaId: replacementMediaId,
    origin: 'replacement',
  })
})

it('respeta alcance y capacidad de consulta', async () => {
  const typeId = await createType('Tipo cola alcance')
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'SCOPE-PENDING',
    mediaTypeId: typeId,
  })
  await assignMedia(ctx, adminCookie, mediaId, personId)

  const noView = await createScopedUser(ctx, adminCookie, {
    email: 'pending-no-view@example.com',
    password: 'contraseña-pending-1',
    roleName: 'Sin consulta medios',
    capabilities: ['personnel.view'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  const denied = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/pending-deliveries?mediaTypeId=${typeId}`,
    headers: cookieHeaders(noView.cookie),
  })
  expect(denied.statusCode).toBe(403)

  const otherBuildingId = await postId('/api/buildings', {
    name: 'Edificio fuera cola',
  })
  const otherViewer = await createScopedUser(ctx, adminCookie, {
    email: 'pending-other-view@example.com',
    password: 'contraseña-pending-2',
    roleName: 'Consulta otra cola',
    capabilities: ['media.view'],
    scopeEntries: [{ kind: 'location', id: otherBuildingId }],
  })
  const outside = await pending({ mediaTypeId: typeId }, otherViewer.cookie)
  expect(outside.total).toBe(0)

  const inside = await pending({ mediaTypeId: typeId })
  expect(inside.total).toBe(1)
})
