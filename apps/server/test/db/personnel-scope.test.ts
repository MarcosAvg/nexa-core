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
  createBaseStructure,
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-personnel-scope-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('filtra el listado de personal por unidad y subárbol asignados', async () => {
  const postUnit = async (name: string, parentId?: string) => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/api/organizational-units',
      headers: cookieHeaders(adminCookie),
      payload: {
        unitTypeId: base.orgTypeId,
        name,
        ...(parentId ? { parentId } : {}),
      },
    })
    assertStatus(response, 201, 'create org unit')
    return response.json<{ id: string }>().id
  }
  const parentId = await postUnit('Operaciones prueba')
  const childId = await postUnit('Seguridad prueba', parentId)
  const otherId = await postUnit('Otra unidad prueba')
  const childPerson = await createPerson(ctx, adminCookie, base, {
    organizationalUnitId: childId,
    firstName: 'Hija',
  })
  const otherPerson = await createPerson(ctx, adminCookie, base, {
    organizationalUnitId: otherId,
    firstName: 'Ajena',
  })
  const roleId = await createRole(ctx, adminCookie, 'Consulta org', [
    'personnel.view',
  ])
  const userId = await createUser(ctx, adminCookie, {
    email: 'org-scope@example.com',
    fullName: 'Consulta org',
    password: 'contraseña-org-1',
    roleId,
  })
  await ctx.app.inject({
    method: 'PUT',
    url: `/api/users/${userId}/scope`,
    headers: cookieHeaders(adminCookie),
    payload: { entries: [{ kind: 'organizational', id: parentId }] },
  })
  const cookie = await login(ctx, 'org-scope@example.com', 'contraseña-org-1')
  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?pageSize=100',
    headers: cookieHeaders(cookie),
  })
  const items = list.json<{ items: Array<{ id: string }> }>().items
  const ids = items.map((item) => item.id)
  expect(ids).toContain(childPerson)
  expect(ids).not.toContain(otherPerson)
  const detail = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${otherPerson}`,
    headers: cookieHeaders(cookie),
  })
  expect(detail.statusCode).toBe(404)
})
