import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import { loginSeedClient } from '../../scripts/seed/api-client.js'
import { ADMIN, DEMO_PASSWORD } from '../../scripts/seed/fixtures.js'
import { runSeed, type SeedSummary } from '../../scripts/seed/run.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let summary: SeedSummary

async function countFor(
  client: Awaited<ReturnType<typeof loginSeedClient>>,
  url: string,
): Promise<number> {
  const result = await client.get<{ total: number }>(url)
  return result.total
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-seed-dev-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  summary = await runSeed(ctx.app)
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('crea cuentas, personal, medios y tiquets consultables', async () => {
  expect(summary.admin.email).toBe(ADMIN.email)
  expect(summary.accounts).toHaveLength(4)
  expect(summary.peopleCount).toBeGreaterThanOrEqual(16)
  expect(summary.mediaCount).toBeGreaterThanOrEqual(19)

  const admin = await loginSeedClient(ctx.app, ADMIN.email, DEMO_PASSWORD)
  expect(
    await countFor(admin, '/api/personnel?pageSize=100'),
  ).toBeGreaterThanOrEqual(16)
  expect(
    await countFor(admin, '/api/access-media?pageSize=100'),
  ).toBeGreaterThanOrEqual(19)
  expect(
    await countFor(admin, '/api/tickets?pageSize=100'),
  ).toBeGreaterThanOrEqual(13)
  expect(
    await countFor(admin, '/api/tickets?status=resolved&pageSize=100'),
  ).toBeGreaterThanOrEqual(1)
  expect(
    await countFor(admin, '/api/tickets?status=paused&pageSize=100'),
  ).toBeGreaterThanOrEqual(1)
  expect(
    await countFor(admin, '/api/notifications?pageSize=100'),
  ).toBeGreaterThanOrEqual(1)
  const unread = await admin.get<{ unreadCount: number }>(
    '/api/notifications/unread-count',
  )
  expect(unread.unreadCount).toBeGreaterThan(0)
})

it('deja estados variados en personal y medios', async () => {
  const admin = await loginSeedClient(ctx.app, ADMIN.email, DEMO_PASSWORD)
  for (const status of ['active', 'blocked', 'terminated']) {
    expect(
      await countFor(
        admin,
        `/api/personnel?administrativeStatus=${status}&pageSize=100`,
      ),
    ).toBeGreaterThanOrEqual(1)
  }
  for (const status of [
    'available',
    'assigned',
    'delivered',
    'blocked',
    'retired',
  ]) {
    expect(
      await countFor(admin, `/api/access-media?status=${status}&pageSize=100`),
    ).toBeGreaterThanOrEqual(1)
  }
})

it('se niega a ejecutarse sobre una base que ya tiene usuarios', async () => {
  await expect(runSeed(ctx.app)).rejects.toThrow(/ya tiene usuarios/)
})

it('usa el flujo actual de accesos y resolución de altas con medios', async () => {
  const admin = await loginSeedClient(ctx.app, ADMIN.email, DEMO_PASSWORD)
  const people = await admin.get<{
    items: Array<{
      email: string | null
      floorAccess: unknown[]
      media: unknown[]
    }>
  }>('/api/personnel?pageSize=100')
  const ana = people.items.find(
    (person) => person.email === 'ana@nexa.example.com',
  )
  expect(ana?.floorAccess.length).toBeGreaterThan(0)
  expect(ana?.media.length).toBeGreaterThan(0)

  const tickets = await admin.get<{
    items: Array<{
      type: string
      requestData: Record<string, unknown>
      resolutionData: Record<string, unknown>
    }>
  }>('/api/tickets?pageSize=100')
  const creations = tickets.items.filter((ticket) => ticket.type === 'creation')
  expect(creations.length).toBeGreaterThanOrEqual(3)
  expect(creations.every((ticket) => Boolean(ticket.requestData.access))).toBe(
    true,
  )
  expect(
    creations.some((ticket) =>
      Array.isArray(ticket.resolutionData.mediaAssignments),
    ),
  ).toBe(true)
  expect(
    creations.some((ticket) =>
      Array.isArray(ticket.resolutionData.unassignedMediaTypes),
    ),
  ).toBe(true)
})

it('deja al solicitante sin la sección de estructura pero con lecturas de formulario', async () => {
  const requester = await loginSeedClient(
    ctx.app,
    'solicitante@nexa.example.com',
    DEMO_PASSWORD,
  )
  const me = await requester.get<{
    user: { capabilities: string[] }
  }>('/api/auth/me')
  expect(me.user.capabilities).not.toContain('structure.view')
  const nodes = await requester.get<{ items: unknown[] }>('/api/location-nodes')
  expect(nodes.items.length).toBeGreaterThan(0)
  const options = await requester.get<{ locationNodes: unknown[] }>(
    '/api/tickets/options',
  )
  expect(options.locationNodes.length).toBeGreaterThan(0)
})
