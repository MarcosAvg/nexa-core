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

it('crea cuentas, personal, medios y tiquetes consultables', async () => {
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
