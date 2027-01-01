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
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'
import {
  configureReferenceMediaTypes,
  createBuildingWithFloor,
  createMediaTypeForBuilding,
  createPass,
  defaultReasonId,
  scanPass,
} from './provisional-access-fixtures.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let reasonId: string
let personId: string
let registerCookie: string

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-provisional-pass-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  reasonId = await defaultReasonId(ctx, adminCookie)
  await configureReferenceMediaTypes(ctx, adminCookie, base.buildingId, [
    base.mediaTypeId,
  ])
  personId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Iris',
    lastName: 'Prado',
    email: 'iris@example.com',
  })
  const register = await createScopedUser(ctx, adminCookie, {
    email: 'escaner@example.com',
    password: 'contraseña-segura',
    roleName: 'Escáner',
    capabilities: ['provisional_access.register'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  registerCookie = register.cookie
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

async function listPersonPasses(cookie = adminCookie) {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/provisional-access/passes/person/${personId}`,
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, 'list person passes')
  return response.json<{ items: Array<{ id: string; token: string }> }>().items
}

it('crea, valida y revoca pases con manage y alcance', async () => {
  const forbidden = await createPass(ctx, registerCookie, {
    personId,
    mediaTypeId: base.mediaTypeId,
    reasonId,
  })
  expect(forbidden.statusCode).toBe(403)
  const created = await createPass(ctx, adminCookie, {
    personId,
    mediaTypeId: base.mediaTypeId,
    reasonId,
  })
  assertStatus(created, 201, 'create pass')
  const pass = created.json<{
    id: string
    token: string
    mediaTypeId: string
    reasonId: string
  }>()
  expect(pass.token).toMatch(/^[A-Za-z0-9_-]{40,128}$/)
  const duplicate = await createPass(ctx, adminCookie, {
    personId,
    mediaTypeId: base.mediaTypeId,
    reasonId,
  })
  expect(duplicate.statusCode).toBe(409)
  expect(duplicate.json()).toMatchObject({ error: { code: 'pass_exists' } })

  const unreferencedType = await createMediaTypeForBuilding(
    ctx,
    adminCookie,
    base.buildingId,
    { name: 'Tipo sin referencia' },
  )
  const invalidType = await createPass(ctx, adminCookie, {
    personId,
    mediaTypeId: unreferencedType,
    reasonId,
  })
  expect(invalidType.statusCode).toBe(422)
  expect(invalidType.json()).toMatchObject({
    error: { code: 'media_type_not_reference' },
  })

  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/provisional-access/passes',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(list, 200, 'list passes')
  expect(
    list.json<{ items: Array<{ id: string }> }>().items.map((p) => p.id),
  ).toContain(pass.id)

  const revoked = await ctx.app.inject({
    method: 'DELETE',
    url: `/api/provisional-access/passes/${pass.id}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(revoked, 204, 'revoke pass')
  expect(await listPersonPasses()).toHaveLength(0)
})

it('expone el correo de la persona en los pases listados', async () => {
  const emailPersonId = await createPerson(ctx, adminCookie, base, {
    email: 'lista@example.com',
  })
  const created = await createPass(ctx, adminCookie, {
    personId: emailPersonId,
    mediaTypeId: base.mediaTypeId,
    reasonId,
  })
  assertStatus(created, 201, 'create pass for list')
  const passId = created.json<{ id: string }>().id
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/provisional-access/passes',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, 'list passes with email')
  const items = response.json<{
    items: Array<{ id: string; personEmail: string | null }>
  }>().items
  expect(items.find((item) => item.id === passId)?.personEmail).toBe(
    'lista@example.com',
  )
})

it('escanea el pase, crea el registro y aplica cooldown y validaciones', async () => {
  const created = await createPass(ctx, adminCookie, {
    personId,
    mediaTypeId: base.mediaTypeId,
    reasonId,
  })
  assertStatus(created, 201, 'create pass for scan')
  const token = created.json<{ token: string }>().token

  const scanned = await scanPass(ctx, registerCookie, {
    token,
    buildingId: base.buildingId,
  })
  assertStatus(scanned, 201, 'scan pass')
  expect(scanned.json()).toMatchObject({
    mediaTypeId: base.mediaTypeId,
    reasonId,
    statusAtRegistration: 'without_media',
  })
  expect(scanned.json<{ passId: string }>().passId).toBeTruthy()

  const cooldown = await scanPass(ctx, registerCookie, {
    token,
    buildingId: base.buildingId,
  })
  expect(cooldown.statusCode).toBe(409)
  expect(cooldown.json()).toMatchObject({ error: { code: 'cooldown' } })
  expect(Number(cooldown.headers['retry-after'])).toBeGreaterThan(0)

  const badToken = await scanPass(ctx, registerCookie, {
    token: 'not-a-token',
    buildingId: base.buildingId,
  })
  expect(badToken.statusCode).toBe(422)

  const missing = await scanPass(ctx, registerCookie, {
    token: 'b'.repeat(43),
    buildingId: base.buildingId,
  })
  expect(missing.statusCode).toBe(404)
})

it('rechaza el pase en un edificio sin su medio de referencia y acepta URL', async () => {
  const other = await createBuildingWithFloor(
    ctx,
    adminCookie,
    'Sin referencia',
  )
  const secondPerson = await createPerson(ctx, adminCookie, base, {
    firstName: 'Mario',
    lastName: 'Cruz',
    email: 'mario@example.com',
  })
  const secondPass = await createPass(ctx, adminCookie, {
    personId: secondPerson,
    mediaTypeId: base.mediaTypeId,
    reasonId,
  })
  assertStatus(secondPass, 201, 'second pass')
  const token = secondPass.json<{ token: string }>().token

  const notApplicable = await scanPass(ctx, adminCookie, {
    token,
    buildingId: other.buildingId,
  })
  expect(notApplicable.statusCode).toBe(422)
  expect(notApplicable.json()).toMatchObject({
    error: { code: 'pass_not_applicable' },
  })

  const viaUrl = await scanPass(ctx, registerCookie, {
    token: `https://nexa.local/acceso-provisional?token=${token}`,
    buildingId: base.buildingId,
  })
  assertStatus(viaUrl, 201, 'scan pass via app URL')
})

it('revoca pases automáticamente al asignar medio o bloquear persona', async () => {
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Nora',
    lastName: 'Gil',
    email: 'nora.gil@example.com',
  })
  const pass = await createPass(ctx, adminCookie, {
    personId: person,
    mediaTypeId: base.mediaTypeId,
    reasonId,
  })
  assertStatus(pass, 201, 'pass before assignment')
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'REV-1',
  })
  await assignMedia(ctx, adminCookie, mediaId, person)
  const afterAssign = await ctx.app.inject({
    method: 'GET',
    url: `/api/provisional-access/passes/person/${person}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(afterAssign.json<{ items: unknown[] }>().items).toHaveLength(0)

  const secondPass = await createPass(ctx, adminCookie, {
    personId: person,
    mediaTypeId: base.mediaTypeId,
    reasonId,
  })
  assertStatus(secondPass, 201, 'pass after assignment')
  const blocked = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${person}/block`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(blocked, 200, 'block person')
  const afterBlock = await ctx.app.inject({
    method: 'GET',
    url: `/api/provisional-access/passes/person/${person}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(afterBlock.json<{ items: unknown[] }>().items).toHaveLength(0)
})

it('revoca el pase al reemplazar el medio del mismo tipo', async () => {
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Óscar',
    lastName: 'Paz',
    email: 'oscar@example.com',
  })
  const oldMedia = await createMedia(ctx, adminCookie, base, {
    identifier: 'REP-OLD',
  })
  const newMedia = await createMedia(ctx, adminCookie, base, {
    identifier: 'REP-NEW',
  })
  await assignMedia(ctx, adminCookie, oldMedia, person)
  const pass = await createPass(ctx, adminCookie, {
    personId: person,
    mediaTypeId: base.mediaTypeId,
    reasonId,
  })
  assertStatus(pass, 201, 'pass before replacement')
  const replaced = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${person}/replace-media`,
    headers: cookieHeaders(adminCookie),
    payload: {
      oldMediaId: oldMedia,
      replacementMediaId: newMedia,
      oldMediaAction: 'return',
    },
  })
  assertStatus(replaced, 201, 'replace media')
  const passes = await ctx.app.inject({
    method: 'GET',
    url: `/api/provisional-access/passes/person/${person}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(passes.json<{ items: unknown[] }>().items).toHaveLength(0)
})
