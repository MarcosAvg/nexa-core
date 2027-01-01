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
  personPayload,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-personnel-email-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('guarda, normaliza, busca y limpia el correo del personal', async () => {
  const invalid = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(adminCookie),
    payload: personPayload(base, { email: 'no-es-correo' }),
  })
  expect(invalid.statusCode).toBe(400)

  const created = await ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(adminCookie),
    payload: personPayload(base, {
      firstName: 'Correo',
      lastName: 'Único',
      email: '  Correo@Example.COM ',
    }),
  })
  assertStatus(created, 201, 'create person with email')
  const person = created.json<{ id: string; email: string | null }>()
  expect(person.email).toBe('correo@example.com')

  const search = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?pageSize=100&search=correo@example.com',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(search, 200, 'search personnel by email')
  expect(
    search
      .json<{ items: Array<{ id: string }> }>()
      .items.map((item) => item.id),
  ).toContain(person.id)

  const cleared = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${person.id}`,
    headers: cookieHeaders(adminCookie),
    payload: { email: null },
  })
  assertStatus(cleared, 200, 'clear personnel email')
  expect(cleared.json<{ email: string | null }>().email).toBeNull()
})

async function saveEmail(cookie: string, personId: string, email: unknown) {
  return ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${personId}/email`,
    headers: cookieHeaders(cookie),
    payload: { email },
  })
}

it('guarda el correo con quien envía responsivas o ve pases', async () => {
  const personId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Sin',
    lastName: 'Correo',
    email: null,
  })
  const scopeEntries = [{ kind: 'location' as const, id: base.buildingId }]
  const responsivaSender = await createScopedUser(ctx, adminCookie, {
    email: 'responsivas-envia@example.com',
    password: 'contraseña-segura',
    roleName: 'Envía responsivas',
    capabilities: ['responsives.view'],
    scopeEntries,
  })
  const saved = await saveEmail(
    responsivaSender.cookie,
    personId,
    '  Nuevo@Example.COM ',
  )
  assertStatus(saved, 200, 'save email as responsiva sender')
  expect(saved.json()).toEqual({ id: personId, email: 'nuevo@example.com' })
  const reloaded = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(reloaded, 200, 'reload person')
  expect(reloaded.json()).toMatchObject({
    firstName: 'Sin',
    lastName: 'Correo',
    email: 'nuevo@example.com',
  })

  const passSender = await createScopedUser(ctx, adminCookie, {
    email: 'pases-ve@example.com',
    password: 'contraseña-segura',
    roleName: 'Consulta pases',
    capabilities: ['provisional_access.view'],
    scopeEntries,
  })
  const passSaved = await saveEmail(
    passSender.cookie,
    personId,
    'pase@example.com',
  )
  assertStatus(passSaved, 200, 'save email as pass viewer')
})

it('rechaza correo inválido o sin capacidad para enviar', async () => {
  const personId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Otro',
    lastName: 'Correo',
    email: null,
  })
  const noSender = await createScopedUser(ctx, adminCookie, {
    email: 'solo-registra@example.com',
    password: 'contraseña-segura',
    roleName: 'Registra accesos',
    capabilities: ['provisional_access.register', 'tickets.create'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  const forbidden = await saveEmail(
    noSender.cookie,
    personId,
    'otro@example.com',
  )
  expect(forbidden.statusCode).toBe(403)

  const invalid = await saveEmail(adminCookie, personId, 'no-es-correo')
  expect(invalid.statusCode).toBe(400)
})

it('oculta el correo fuera de alcance y respeta alcance al guardar', async () => {
  const personId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Ajeno',
    lastName: 'Correo',
    email: null,
  })
  const otherBuilding = await ctx.app.inject({
    method: 'POST',
    url: '/api/buildings',
    headers: cookieHeaders(adminCookie),
    payload: { name: 'Edificio sin alcance' },
  })
  assertStatus(otherBuilding, 201, 'create other building')
  const outside = await createScopedUser(ctx, adminCookie, {
    email: 'fuera-alcance@example.com',
    password: 'contraseña-segura',
    roleName: 'Responsivas fuera',
    capabilities: ['responsives.view'],
    scopeEntries: [
      { kind: 'location', id: otherBuilding.json<{ id: string }>().id },
    ],
  })
  const hidden = await saveEmail(outside.cookie, personId, 'fuera@example.com')
  expect(hidden.statusCode).toBe(404)
})
