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
let otherBuildingId: string

async function otherBuildingUser(
  roleName: string,
  capabilities: string[],
  email: string,
): Promise<string> {
  const user = await createScopedUser(ctx, adminCookie, {
    email,
    password: 'contraseña-scope-1',
    roleName,
    capabilities,
    scopeEntries: [{ kind: 'location', id: otherBuildingId }],
  })
  return user.cookie
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-api-gaps-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  personId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Ana',
    lastName: 'Pérez',
    employeeNumber: 'EMP-100',
  })
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/location-nodes',
    headers: cookieHeaders(adminCookie),
    payload: {
      nodeTypeId: base.buildingTypeId,
      name: 'Edificio Otro',
      hasAccessControl: true,
    },
  })
  otherBuildingId = response.json<{ id: string }>().id
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('devuelve historial de asignaciones y oculta medios fuera de alcance', async () => {
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-HIST',
  })
  const firstAssignment = await assignMedia(ctx, adminCookie, mediaId, personId)
  await uploadResponsiva(ctx, adminCookie, firstAssignment)
  const returned = await ctx.app.inject({
    method: 'POST',
    url: `/api/assignments/${firstAssignment}/return`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(returned, 200, 'return assignment')
  await assignMedia(ctx, adminCookie, mediaId, personId)

  const history = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${mediaId}/assignments`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(history, 200, 'assignment history')
  const items = history.json<{
    items: Array<{ endedAt: string | null; personName: string }>
  }>().items
  expect(items).toHaveLength(2)
  expect(items[0]?.endedAt).toBeNull()
  expect(items[0]?.personName).toContain('Ana')

  const personMedia = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${personId}/media`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(personMedia, 200, 'person media')
  expect(
    personMedia
      .json<{ items: Array<{ id: string; status: string }> }>()
      .items.some((item) => item.id === mediaId && item.status === 'assigned'),
  ).toBe(true)

  const scopedCookie = await otherBuildingUser(
    'Lector medio externo',
    ['media.view'],
    'media-scope@example.com',
  )
  const hiddenMedia = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(scopedCookie),
  })
  expect(hiddenMedia.statusCode).toBe(404)
  const hiddenHistory = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${mediaId}/assignments`,
    headers: cookieHeaders(scopedCookie),
  })
  expect(hiddenHistory.statusCode).toBe(404)
})

it('lista responsivas con filtros y respeta capacidades y alcance', async () => {
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-DOCS',
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, personId)
  const documentId = await uploadResponsiva(ctx, adminCookie, assignmentId)

  const byPerson = await ctx.app.inject({
    method: 'GET',
    url: `/api/signed-documents?personId=${personId}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(byPerson, 200, 'list signed documents')
  const listed = byPerson.json<{
    items: Array<{ id: string; assignmentId: string }>
  }>()
  expect(listed.items.some((item) => item.id === documentId)).toBe(true)

  const byAssignment = await ctx.app.inject({
    method: 'GET',
    url: `/api/signed-documents?assignmentId=${assignmentId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(byAssignment.json<{ total: number }>().total).toBe(1)

  const forbiddenUser = await createScopedUser(ctx, adminCookie, {
    email: 'no-responsivas@example.com',
    password: 'contraseña-scope-2',
    roleName: 'Sin responsivas',
    capabilities: ['media.view'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  const forbidden = await ctx.app.inject({
    method: 'GET',
    url: '/api/signed-documents',
    headers: cookieHeaders(forbiddenUser.cookie),
  })
  expect(forbidden.statusCode).toBe(403)

  const scopedCookie = await otherBuildingUser(
    'Lector responsivas externo',
    ['responsives.view'],
    'responsivas-scope@example.com',
  )
  const scopedList = await ctx.app.inject({
    method: 'GET',
    url: '/api/signed-documents',
    headers: cookieHeaders(scopedCookie),
  })
  expect(scopedList.json<{ total: number }>().total).toBe(0)
  const hiddenFile = await ctx.app.inject({
    method: 'GET',
    url: `/api/signed-documents/${documentId}/file`,
    headers: cookieHeaders(scopedCookie),
  })
  expect(hiddenFile.statusCode).toBe(404)
})

it('busca personal por nombre y número de empleado', async () => {
  const foundByName = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?search=Ana',
    headers: cookieHeaders(adminCookie),
  })
  expect(foundByName.json<{ total: number }>().total).toBe(1)

  const foundByNumber = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?search=EMP-100',
    headers: cookieHeaders(adminCookie),
  })
  expect(foundByNumber.json<{ total: number }>().total).toBe(1)

  const notFound = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?search=Inexistente',
    headers: cookieHeaders(adminCookie),
  })
  expect(notFound.json<{ total: number }>().total).toBe(0)
})
