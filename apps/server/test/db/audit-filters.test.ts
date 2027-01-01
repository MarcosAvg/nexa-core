import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-audit-filters-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

async function auditGet<T>(url: string): Promise<T> {
  const response = await ctx.app.inject({
    method: 'GET',
    url,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, `GET ${url}`)
  return response.json<T>()
}

it('expone opciones de filtro y nombres legibles', async () => {
  const options = await auditGet<{
    actors: Array<{ id: string; fullName: string; email: string }>
    entityTypes: string[]
    actions: string[]
  }>('/api/audit-events/options')
  expect(options.actors.length).toBeGreaterThan(0)
  expect(options.entityTypes).toContain('user')
  expect(options.actions).toContain('created')

  const enriched = await auditGet<{
    items: Array<{
      actorName: string | null
      actorEmail: string | null
      entityLabel: string | null
    }>
  }>('/api/audit-events?entityType=user')
  expect(
    enriched.items.some(
      (item) => item.actorName && item.actorEmail && item.entityLabel,
    ),
  ).toBe(true)
})

it('busca por nombre del registro y filtra por acción y referencia', async () => {
  const created = await ctx.app.inject({
    method: 'POST',
    url: '/api/buildings',
    headers: cookieHeaders(adminCookie),
    payload: { name: 'Edificio Búsqueda' },
  })
  assertStatus(created, 201, 'create building')

  const params = new URLSearchParams({ q: 'Edificio Busqueda' })
  const searched = await auditGet<{
    items: Array<{ entityType: string; entityLabel: string | null }>
  }>(`/api/audit-events?${params.toString()}`)
  expect(
    searched.items.some(
      (item) =>
        item.entityType === 'building' &&
        item.entityLabel === 'Edificio Búsqueda',
    ),
  ).toBe(true)

  const byAction = await auditGet<{ items: Array<{ action: string }> }>(
    '/api/audit-events?action=created',
  )
  expect(byAction.items.length).toBeGreaterThan(0)
  expect(
    byAction.items.every((item) =>
      ['created', 'updated'].includes(item.action),
    ),
  ).toBe(true)

  const withoutTicket = await auditGet<{
    items: Array<{ ticketId: string | null }>
  }>('/api/audit-events?hasTicket=false')
  expect(withoutTicket.items.every((item) => item.ticketId === null)).toBe(true)
})
