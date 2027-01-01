import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Client } from 'pg'
import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createRole,
  createUser,
  login,
  setupAdmin,
} from './api-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let owner: Client

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-audit-api-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  owner = new Client({ connectionString: process.env.MIGRATION_DATABASE_URL })
  await owner.connect()
})

afterAll(async () => {
  await owner.end()
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('consulta y purga auditoría solo con capacidades administrativas', async () => {
  const roleId = await createRole(
    ctx,
    adminCookie,
    'Operador sin auditoría',
    [],
  )
  await createUser(ctx, adminCookie, {
    email: 'operator@example.com',
    fullName: 'Operador',
    password: 'contraseña-operador-9',
    roleId,
  })
  const operatorCookie = await login(
    ctx,
    'operator@example.com',
    'contraseña-operador-9',
  )

  const forbidden = await ctx.app.inject({
    method: 'GET',
    url: '/api/audit-events',
    headers: cookieHeaders(operatorCookie),
  })
  expect(forbidden.statusCode).toBe(403)

  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/audit-events?entityType=user',
    headers: cookieHeaders(adminCookie),
  })
  expect(list.statusCode).toBe(200)
  expect(list.json<{ total: number }>().total).toBeGreaterThan(0)

  const future = await ctx.app.inject({
    method: 'POST',
    url: '/api/audit-events/purge',
    headers: cookieHeaders(adminCookie),
    payload: { cutoffAt: '2999-01-01T00:00:00.000Z' },
  })
  expect(future.statusCode).toBe(422)

  await owner.query(`
    update public.audit_events
    set created_at = '2000-01-01T00:00:00Z'
    where id = (select min(id) from public.audit_events)
  `)
  const purge = await ctx.app.inject({
    method: 'POST',
    url: '/api/audit-events/purge',
    headers: cookieHeaders(adminCookie),
    payload: { cutoffAt: '2001-01-01T00:00:00.000Z' },
  })
  assertStatus(purge, 200, 'purge audit')
  expect(purge.json<{ deletedCount: number }>().deletedCount).toBe(1)

  const after = await ctx.app.inject({
    method: 'GET',
    url: '/api/audit-events?entityType=audit_event',
    headers: cookieHeaders(adminCookie),
  })
  const events = after.json<{ items: Array<{ action: string }> }>().items
  expect(events.some((event) => event.action === 'purged')).toBe(true)
})

it('expone opciones de filtro y nombres legibles', async () => {
  const options = await ctx.app.inject({
    method: 'GET',
    url: '/api/audit-events/options',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(options, 200, 'audit options')
  const optionsBody = options.json<{
    actors: Array<{ id: string; fullName: string; email: string }>
    entityTypes: string[]
  }>()
  expect(optionsBody.actors.length).toBeGreaterThan(0)
  expect(optionsBody.entityTypes).toContain('user')

  const enriched = await ctx.app.inject({
    method: 'GET',
    url: '/api/audit-events?entityType=user',
    headers: cookieHeaders(adminCookie),
  })
  const enrichedItems = enriched.json<{
    items: Array<{
      actorName: string | null
      actorEmail: string | null
      entityLabel: string | null
    }>
  }>().items
  expect(
    enrichedItems.some(
      (item) => item.actorName && item.actorEmail && item.entityLabel,
    ),
  ).toBe(true)
})

type BasicUser = { id: string; cookie: string }

function requestAs(
  cookie: string,
  method: 'DELETE' | 'GET' | 'PATCH' | 'POST',
  url: string,
  payload?: Record<string, unknown>,
) {
  return ctx.app.inject({
    method,
    url,
    headers: cookieHeaders(cookie),
    payload,
  })
}

async function createBasicUsers(
  prefix: string,
): Promise<[BasicUser, BasicUser]> {
  const roleId = await createRole(ctx, adminCookie, `Básico ${prefix}`, [])
  const firstId = await createUser(ctx, adminCookie, {
    email: `${prefix}-first@example.com`,
    fullName: 'Primera',
    password: 'contraseña-primera-1',
    roleId,
  })
  const secondId = await createUser(ctx, adminCookie, {
    email: `${prefix}-second@example.com`,
    fullName: 'Segunda',
    password: 'contraseña-segunda-1',
    roleId,
  })
  const firstCookie = await login(
    ctx,
    `${prefix}-first@example.com`,
    'contraseña-primera-1',
  )
  const secondCookie = await login(
    ctx,
    `${prefix}-second@example.com`,
    'contraseña-segunda-1',
  )
  return [
    { id: firstId, cookie: firstCookie },
    { id: secondId, cookie: secondCookie },
  ]
}

it('aísla las notificaciones por cuenta y permite marcarlas como leídas', async () => {
  const [firstUser, secondUser] = await createBasicUsers('read')
  await ctx.app.inject({
    method: 'PATCH',
    url: `/api/users/${firstUser.id}`,
    headers: cookieHeaders(adminCookie),
    payload: { hasGlobalScope: true },
  })
  const first = await ctx.app.inject({
    method: 'GET',
    url: '/api/notifications',
    headers: cookieHeaders(firstUser.cookie),
  })
  const items = first.json<{
    items: Array<{ id: string; eventType: string; readAt: string | null }>
    unreadCount: number
  }>()
  expect(items.items.some((item) => item.eventType === 'account.updated')).toBe(
    true,
  )
  expect(items.unreadCount).toBeGreaterThan(0)

  const unread = await ctx.app.inject({
    method: 'GET',
    url: '/api/notifications/unread-count',
    headers: cookieHeaders(firstUser.cookie),
  })
  assertStatus(unread, 200, 'unread count')
  expect(unread.json<{ unreadCount: number }>().unreadCount).toBe(
    items.unreadCount,
  )

  const second = await ctx.app.inject({
    method: 'GET',
    url: '/api/notifications',
    headers: cookieHeaders(secondUser.cookie),
  })
  expect(second.json<{ total: number }>().total).toBe(0)
  const secondUnread = await ctx.app.inject({
    method: 'GET',
    url: '/api/notifications/unread-count',
    headers: cookieHeaders(secondUser.cookie),
  })
  expect(secondUnread.json<{ unreadCount: number }>().unreadCount).toBe(0)

  const target = items.items.find(
    (item) => item.eventType === 'account.updated',
  )
  const read = await ctx.app.inject({
    method: 'POST',
    url: `/api/notifications/${target?.id}/read`,
    headers: cookieHeaders(firstUser.cookie),
  })
  assertStatus(read, 200, 'mark read')
  expect(read.json<{ readAt: string | null }>().readAt).not.toBeNull()

  const readAll = await ctx.app.inject({
    method: 'POST',
    url: '/api/notifications/read-all',
    headers: cookieHeaders(firstUser.cookie),
  })
  assertStatus(readAll, 200, 'read all')
})

it('elimina notificaciones propias una por una y todas sin tocar las ajenas', async () => {
  const [first, second] = await createBasicUsers('delete')
  const scope = { hasGlobalScope: true }
  await requestAs(adminCookie, 'PATCH', `/api/users/${first.id}`, scope)
  await requestAs(adminCookie, 'PATCH', `/api/users/${first.id}`, scope)
  await requestAs(adminCookie, 'PATCH', `/api/users/${second.id}`, scope)

  const firstList = await requestAs(first.cookie, 'GET', '/api/notifications')
  const firstItems = firstList.json<{ items: Array<{ id: string }> }>().items
  expect(firstItems.length).toBeGreaterThan(1)
  const secondList = await requestAs(second.cookie, 'GET', '/api/notifications')
  const secondItems = secondList.json<{ items: Array<{ id: string }> }>().items
  expect(secondItems[0]).toBeDefined()

  const foreign = await requestAs(
    first.cookie,
    'DELETE',
    `/api/notifications/${secondItems[0]?.id}`,
  )
  expect(foreign.statusCode).toBe(404)

  const deletedOne = await requestAs(
    first.cookie,
    'DELETE',
    `/api/notifications/${firstItems[0]?.id}`,
  )
  assertStatus(deletedOne, 204, 'delete one notification')
  const deletedAgain = await requestAs(
    first.cookie,
    'DELETE',
    `/api/notifications/${firstItems[0]?.id}`,
  )
  expect(deletedAgain.statusCode).toBe(404)

  const deletedAll = await requestAs(
    first.cookie,
    'DELETE',
    '/api/notifications',
  )
  assertStatus(deletedAll, 200, 'delete all notifications')
  expect(deletedAll.json<{ deleted: number }>().deleted).toBe(
    firstItems.length - 1,
  )

  const firstAfter = await requestAs(first.cookie, 'GET', '/api/notifications')
  expect(firstAfter.json<{ total: number }>().total).toBe(0)
  const firstUnread = await requestAs(
    first.cookie,
    'GET',
    '/api/notifications/unread-count',
  )
  expect(firstUnread.json<{ unreadCount: number }>().unreadCount).toBe(0)

  const secondAfter = await requestAs(
    second.cookie,
    'GET',
    '/api/notifications',
  )
  expect(secondAfter.json<{ total: number }>().total).toBe(secondItems.length)
})
