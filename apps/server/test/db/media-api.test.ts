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
  assignMedia,
  createBaseStructure,
  createMedia,
  createPerson,
  setPersonAccess,
  TINY_PNG_BASE64,
  uploadResponsiva,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'
import { mediaManagerScope } from './media-scope-helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let personId: string

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-media-api-'))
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

async function mediaStatus(mediaId: string): Promise<string> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(adminCookie),
  })
  return response.json<{ status: string }>().status
}

it('permite el mismo folio en tipos distintos, pero no repetirlo en el mismo tipo', async () => {
  const typeResponse = await ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(adminCookie),
    payload: {
      name: 'Tipo con folios independientes',
      buildingIds: [],
    },
  })
  assertStatus(typeResponse, 201, 'second media type')
  const otherTypeId = typeResponse.json<{ id: string }>().id
  const first = await ctx.app.inject({
    method: 'POST',
    url: '/api/access-media',
    headers: cookieHeaders(adminCookie),
    payload: { mediaTypeId: base.mediaTypeId, identifier: 'DUP-001' },
  })
  assertStatus(first, 201, 'first scoped identifier')
  const second = await ctx.app.inject({
    method: 'POST',
    url: '/api/access-media',
    headers: cookieHeaders(adminCookie),
    payload: { mediaTypeId: otherTypeId, identifier: 'DUP-001' },
  })
  assertStatus(second, 201, 'same identifier in another type')
  const duplicate = await ctx.app.inject({
    method: 'POST',
    url: '/api/access-media',
    headers: cookieHeaders(adminCookie),
    payload: { mediaTypeId: otherTypeId, identifier: 'dup-001' },
  })
  expect(duplicate.statusCode).toBe(409)
  expect(duplicate.json()).toMatchObject({
    error: { code: 'identifier_taken' },
  })
  const lookup = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/lookup?identifier=DUP-001&mediaTypeId=${base.mediaTypeId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(lookup.statusCode).toBe(200)
  expect(
    lookup.json<{ media: { identifier: string } | null }>().media?.identifier,
  ).toBe('DUP-001')
})

it('asigna, entrega con responsiva adjunta y descarga el PDF', async () => {
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-A',
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, personId)
  expect(await mediaStatus(mediaId)).toBe('assigned')

  const documentId = await uploadResponsiva(ctx, adminCookie, assignmentId)
  expect(await mediaStatus(mediaId)).toBe('delivered')

  const file = await ctx.app.inject({
    method: 'GET',
    url: `/api/signed-documents/${documentId}/file`,
    headers: cookieHeaders(adminCookie),
  })
  expect(file.statusCode).toBe(200)
  expect(file.headers['content-type']).toContain('application/pdf')
  expect(file.rawPayload.subarray(0, 5).toString('ascii')).toBe('%PDF-')

  const duplicate = await ctx.app.inject({
    method: 'POST',
    url: `/api/assignments/${assignmentId}/responsivas/uploaded`,
    headers: cookieHeaders(adminCookie),
    payload: {
      fileName: 'otra.pdf',
      contentBase64: Buffer.from('%PDF-1.4\n%%EOF\n').toString('base64'),
    },
  })
  expect(duplicate.statusCode).toBe(409)
  expect(duplicate.json()).toMatchObject({ error: { code: 'already_signed' } })
})

it('genera responsiva con firma y valida nodos con control en el ámbito', async () => {
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-B',
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, personId)
  const generated = await ctx.app.inject({
    method: 'POST',
    url: `/api/assignments/${assignmentId}/responsivas/generated`,
    headers: cookieHeaders(adminCookie),
    payload: {
      templateId: base.templateId,
      content: { nombre: 'Ana Pérez', folio: 'MED-B' },
      signaturePngBase64: TINY_PNG_BASE64,
    },
  })
  assertStatus(generated, 201, 'generated responsiva')
  const documentId = generated.json<{ id: string }>().id
  const file = await ctx.app.inject({
    method: 'GET',
    url: `/api/signed-documents/${documentId}/file`,
    headers: cookieHeaders(adminCookie),
  })
  expect(file.statusCode).toBe(200)
  expect(file.rawPayload.subarray(0, 5).toString('ascii')).toBe('%PDF-')

  const invalidNode = await ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(adminCookie),
    payload: {
      name: 'Tipo con edificio inexistente',
      buildingIds: ['00000000-0000-4000-8000-000000000001'],
    },
  })
  expect(invalidNode.statusCode).toBe(422)
  expect(invalidNode.json()).toMatchObject({
    error: { code: 'invalid_building' },
  })
})

type DeliveredMedia = {
  targetId: string
  mediaId: string
  assignmentId: string
}

async function deliveredMediaForNewPerson(): Promise<DeliveredMedia> {
  const targetId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Situación',
    lastName: 'Acceso',
  })
  await setPersonAccess(ctx, adminCookie, targetId, [
    { mediaTypeId: base.mediaTypeId, floorIds: [base.floorId] },
  ])
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: `MED-${targetId.slice(0, 8)}`,
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, targetId)
  await uploadResponsiva(ctx, adminCookie, assignmentId)
  return { targetId, mediaId, assignmentId }
}

it('calcula la situación por tipos requeridos del perfil', async () => {
  const secondType = (
    await ctx.app.inject({
      method: 'POST',
      url: '/api/media-types',
      headers: cookieHeaders(adminCookie),
      payload: {
        name: 'Tipo alterno',
        buildingIds: [base.buildingId],
      },
    })
  ).json<{ id: string }>().id
  const targetId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Perfil',
    lastName: 'Variable',
  })
  await setPersonAccess(ctx, adminCookie, targetId, [
    { mediaTypeId: base.mediaTypeId, floorIds: [base.floorId] },
    { mediaTypeId: secondType, floorIds: [base.floorId] },
  ])
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-PROFILE',
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, targetId)
  await uploadResponsiva(ctx, adminCookie, assignmentId)

  const situation = async () =>
    (
      await ctx.app.inject({
        method: 'GET',
        url: `/api/personnel/${targetId}`,
        headers: cookieHeaders(adminCookie),
      })
    ).json<{ accessSituation: string }>().accessSituation
  expect(await situation()).toBe('partial')

  await setPersonAccess(ctx, adminCookie, targetId, [
    { mediaTypeId: base.mediaTypeId, floorIds: [base.floorId] },
  ])
  expect(await situation()).toBe('complete')

  await setPersonAccess(ctx, adminCookie, targetId, [])
  expect(await situation()).toBe('without_access')
})

it('bloquea, desbloquea, da de baja y reactiva medios con la persona', async () => {
  const { targetId, mediaId } = await deliveredMediaForNewPerson()
  const block = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${targetId}/block`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(block, 200, 'block')
  expect(await mediaStatus(mediaId)).toBe('blocked')

  const unblock = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${targetId}/unblock`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(unblock, 200, 'unblock')
  expect(await mediaStatus(mediaId)).toBe('delivered')

  const terminate = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${targetId}/terminate`,
    headers: cookieHeaders(adminCookie),
    payload: { mediaAction: 'return' },
  })
  assertStatus(terminate, 200, 'terminate')
  expect(await mediaStatus(mediaId)).toBe('available')

  const reactivate = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${targetId}/reactivate`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(reactivate, 200, 'reactivate')
  expect(await mediaStatus(mediaId)).toBe('available')
})

it('exige capacidad para administrar el inventario de medios', async () => {
  const viewerRole = await createRole(ctx, adminCookie, 'Lector medios', [
    'media.view',
  ])
  await createUser(ctx, adminCookie, {
    email: 'media-viewer@example.com',
    fullName: 'Lectora',
    password: 'contraseña-lectora-1',
    roleId: viewerRole,
  })
  const viewerCookie = await login(
    ctx,
    'media-viewer@example.com',
    'contraseña-lectora-1',
  )
  const forbidden = await ctx.app.inject({
    method: 'POST',
    url: '/api/access-media',
    headers: cookieHeaders(viewerCookie),
    payload: {
      mediaTypeId: base.mediaTypeId,
      identifier: 'NOPE',
    },
  })
  expect(forbidden.statusCode).toBe(403)
})

it('respeta el alcance del tipo de medio al crear medios', async () => {
  const { typeId, managerCookie } = await mediaManagerScope(
    ctx,
    adminCookie,
    base,
  )
  const outOfScope = await ctx.app.inject({
    method: 'POST',
    url: '/api/access-media',
    headers: cookieHeaders(adminCookie),
    payload: {
      mediaTypeId: typeId,
      identifier: 'SCOPE-NO',
    },
  })
  expect(outOfScope.statusCode).toBe(201)
  const forbidden = await ctx.app.inject({
    method: 'POST',
    url: '/api/access-media',
    headers: cookieHeaders(managerCookie),
    payload: {
      mediaTypeId: typeId,
      identifier: 'SCOPE-YES',
    },
  })
  expect(forbidden.statusCode).toBe(404)
})
