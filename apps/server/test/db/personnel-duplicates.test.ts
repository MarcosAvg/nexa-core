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
  createBaseStructure,
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let jorgeId: string
let anaId: string
let boId: string

async function candidates(cookie: string, firstName: string, lastName: string) {
  const params = new URLSearchParams({ firstName, lastName })
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/duplicate-candidates?${params.toString()}`,
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, 'duplicate candidates')
  return response.json<{
    items: Array<{
      id: string
      inScope: boolean
      mediaTypeNames: string[]
    }>
  }>().items
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-personnel-duplicates-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  jorgeId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Jorge',
    lastName: 'Pérez',
  })
  anaId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Ana',
    lastName: 'López',
  })
  boId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Bo',
    lastName: 'Díaz',
  })
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('devuelve candidatos con una diferencia de un carácter', async () => {
  const typoName = await candidates(adminCookie, 'Jorje', 'Perez')
  expect(typoName.map((item) => item.id)).toContain(jorgeId)

  const typoLast = await candidates(adminCookie, 'Jorge', 'Peres')
  expect(typoLast.map((item) => item.id)).toContain(jorgeId)

  const shortName = await candidates(adminCookie, 'Ani', 'Lopez')
  expect(shortName.map((item) => item.id)).toContain(anaId)
})

it('no devuelve nombres lejanos ni nombres cortos con diferencia', async () => {
  const different = await candidates(adminCookie, 'Jorje', 'Gómez')
  expect(different.map((item) => item.id)).not.toContain(jorgeId)

  const shortTypo = await candidates(adminCookie, 'An', 'Díaz')
  expect(shortTypo.map((item) => item.id)).not.toContain(boId)

  const shortExact = await candidates(adminCookie, 'Bo', 'Díaz')
  expect(shortExact.map((item) => item.id)).toContain(boId)
})

it('busca duplicados fuera de alcance sin habilitar detalle', async () => {
  const postUnit = async (name: string, parentId?: string) => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/api/organizational-units',
      headers: cookieHeaders(adminCookie),
      payload: { name, ...(parentId ? { parentId } : {}) },
    })
    assertStatus(response, 201, 'create org unit')
    return response.json<{ id: string }>().id
  }
  const parentId = await postUnit('Unidad duplicados padre')
  const childId = await postUnit('Unidad duplicados hija', parentId)
  const otherId = await postUnit('Unidad duplicados ajena')
  const inScopeId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Rosa',
    lastName: 'Luna',
    organizationalUnitId: childId,
  })
  const outOfScopeId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Rosa',
    lastName: 'Luna',
    organizationalUnitId: otherId,
  })
  const viewer = await createScopedUser(ctx, adminCookie, {
    email: 'duplicates-viewer@example.com',
    password: 'contraseña-duplicados-1',
    roleName: 'Consulta duplicados',
    capabilities: ['personnel.view'],
    scopeEntries: [{ kind: 'organizational', id: parentId }],
  })
  const visible = await candidates(viewer.cookie, 'Rosa', 'Luni')
  const visibleIds = visible.map((item) => item.id)
  expect(visibleIds).toContain(inScopeId)
  expect(visibleIds).toContain(outOfScopeId)
  expect(visible.find((item) => item.id === inScopeId)?.inScope).toBe(true)
  const hidden = visible.find((item) => item.id === outOfScopeId)
  expect(hidden?.inScope).toBe(false)
  expect(hidden?.mediaTypeNames).toEqual([])

  const forbidden = await createScopedUser(ctx, adminCookie, {
    email: 'duplicates-forbidden@example.com',
    password: 'contraseña-duplicados-2',
    roleName: 'Sin consulta duplicados',
    capabilities: ['media.view'],
  })
  const denied = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel/duplicate-candidates?firstName=Rosa&lastName=Luna',
    headers: cookieHeaders(forbidden.cookie),
  })
  expect(denied.statusCode).toBe(403)
})
