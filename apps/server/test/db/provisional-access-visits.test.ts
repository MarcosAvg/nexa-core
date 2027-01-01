import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it, vi } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createScopedUser,
  setupAdmin,
} from './api-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let registerCookie: string
let viewCookie: string
let calledUrl = ''

const fakeFetch = async (input: string | URL | Request) => {
  calledUrl = String(input)
  return new Response(
    JSON.stringify([
      {
        nombre: 'SECRETARIA',
        nombreUsuario: 'Visitante Externo',
        motivoVisita: 'Reunión',
        ubicacion: 'Torre',
        piso: 3,
        fecha: '2026-12-17T00:00:00',
        hora: '10:15:00',
        folio: '171226T101500000001',
        acompanantes: 1,
        registra: 'Recepción',
        valido: 1,
      },
    ]),
    { status: 200, headers: { 'content-type': 'application/json' } },
  )
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-provisional-visit-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  const register = await createScopedUser(ctx, adminCookie, {
    email: 'visitas@example.com',
    password: 'contraseña-segura',
    roleName: 'Verificación visitas',
    capabilities: ['provisional_access.register'],
  })
  registerCookie = register.cookie
  const view = await createScopedUser(ctx, adminCookie, {
    email: 'solo-ver@example.com',
    password: 'contraseña-segura',
    roleName: 'Solo consulta',
    capabilities: ['provisional_access.view'],
  })
  viewCookie = view.cookie
  vi.stubGlobal('fetch', fakeFetch)
})

afterAll(async () => {
  vi.unstubAllGlobals()
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('verifica un QR de Mi Oficina con capacidad de registro', async () => {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/provisional-access/visits/verify',
    headers: cookieHeaders(registerCookie),
    payload: { folio: '171226T101500000001' },
  })
  assertStatus(response, 200, 'verify visit')
  expect(calledUrl).toBe(
    'https://mioficina.nl.gob.mx/ws/api/RegistroVisitas/Verificar/171226T101500000001',
  )
  expect(response.json()).toMatchObject({
    status: 'accepted',
    fields: {
      visitorName: 'Visitante Externo',
      entity: 'SECRETARIA',
      reason: 'Reunión',
      location: 'Torre',
      floor: '3',
      date: '2026-12-17',
      time: '10:15',
      companions: 1,
      registeredBy: 'Recepción',
    },
  })
})

it('rechaza folios inválidos y usuarios sin capacidad de registro', async () => {
  const invalid = await ctx.app.inject({
    method: 'POST',
    url: '/api/provisional-access/visits/verify',
    headers: cookieHeaders(registerCookie),
    payload: { folio: 'folio con espacios!' },
  })
  expect(invalid.statusCode).toBe(400)

  const forbidden = await ctx.app.inject({
    method: 'POST',
    url: '/api/provisional-access/visits/verify',
    headers: cookieHeaders(viewCookie),
    payload: { folio: '171226T101500000001' },
  })
  expect(forbidden.statusCode).toBe(403)
})
