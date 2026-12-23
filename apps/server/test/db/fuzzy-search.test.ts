import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createRole,
  createUser,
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
let marcosId: string
let mediaId: string
let userId: string

async function search(url: string) {
  const response = await ctx.app.inject({
    method: 'GET',
    url,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, 'search')
  return response.json<{
    items: Array<{ id: string }>
    total: number
  }>()
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-fuzzy-search-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  marcosId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Marcos Adrián',
    lastName: 'Valenzuela Gutiérrez',
    email: 'marcos@example.com',
  })
  await createPerson(ctx, adminCookie, base, {
    firstName: 'Ana',
    lastName: 'López',
  })
  mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-FUZZY-001',
  })
  await assignMedia(ctx, adminCookie, mediaId, marcosId)
  const roleId = await createRole(ctx, adminCookie, 'Rol búsqueda', [
    'media.view',
  ])
  userId = await createUser(ctx, adminCookie, {
    email: 'marcos.fuzzy@example.com',
    fullName: 'Marcos Adrián Valenzuela Gutiérrez',
    password: 'contraseña-fuzzy-1',
    roleId,
  })
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('encuentra personal con errores y nombres mezclados', async () => {
  const query = (term: string) =>
    search(`/api/personnel?pageSize=100&search=${encodeURIComponent(term)}`)

  const typo = await query('marcus velenzual')
  expect(typo.items.map((item) => item.id)).toContain(marcosId)

  const mixed = await query('valenzuela marcos')
  expect(mixed.items.map((item) => item.id)).toContain(marcosId)

  const accentless = await query('gutierrez')
  expect(accentless.items.map((item) => item.id)).toContain(marcosId)

  const wrongPerson = await query('marcus lopez')
  expect(wrongPerson.items.map((item) => item.id)).not.toContain(marcosId)
})

it('aplica búsqueda difusa a medios y usuarios', async () => {
  const media = await search(
    `/api/access-media?pageSize=100&search=${encodeURIComponent('marcus velenzual')}`,
  )
  expect(media.items.map((item) => item.id)).toContain(mediaId)

  const mediaFolio = await search('/api/access-media?pageSize=100&search=FUZZY')
  expect(mediaFolio.items.map((item) => item.id)).toContain(mediaId)

  const users = await search(
    `/api/users?pageSize=100&search=${encodeURIComponent('marcus velenzual')}`,
  )
  expect(users.items.map((item) => item.id)).toContain(userId)

  const userEmail = await search(
    `/api/users?pageSize=100&search=${encodeURIComponent('marcos.fuzzy')}`,
  )
  expect(userEmail.items.map((item) => item.id)).toContain(userId)
})
