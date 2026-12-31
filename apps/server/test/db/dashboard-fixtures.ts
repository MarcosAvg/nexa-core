import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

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
  setPersonAccess,
  uploadResponsiva,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

export type DashboardFixture = {
  ctx: TestContext
  filesDir: string
  adminCookie: string
  base: BaseStructure
  buildingB: string
  floorB: string
  unitB: string
  mediaTypeB: string
  p5: string
  p6: string
  requester: Awaited<ReturnType<typeof createScopedUser>>
}

type ExtraStructure = {
  buildingB: string
  floorB: string
  unitB: string
  mediaTypeB: string
}

async function postId(
  ctx: TestContext,
  cookie: string,
  url: string,
  payload: Record<string, unknown>,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url,
    headers: cookieHeaders(cookie),
    payload,
  })
  assertStatus(response, 201, `POST ${url}`)
  return response.json<{ id: string }>().id
}

async function createExtraStructure(
  ctx: TestContext,
  adminCookie: string,
): Promise<ExtraStructure> {
  const buildingB = await postId(ctx, adminCookie, '/api/buildings', {
    name: 'Edificio Norte',
  })
  const floorB = await postId(ctx, adminCookie, '/api/floors', {
    buildingId: buildingB,
    name: 'Piso Norte 1',
  })
  const unitB = await postId(ctx, adminCookie, '/api/organizational-units', {
    name: 'Unidad Norte',
  })
  const mediaTypeB = await postId(ctx, adminCookie, '/api/media-types', {
    name: 'Credencial Norte',
    buildingIds: [buildingB],
  })
  return { buildingB, floorB, unitB, mediaTypeB }
}

async function seedPersonWithMedia(
  ctx: TestContext,
  adminCookie: string,
  base: BaseStructure,
) {
  const p1 = await createPerson(ctx, adminCookie, base, {
    firstName: 'Uno',
    email: 'uno@example.com',
  })
  await setPersonAccess(ctx, adminCookie, p1, {
    floorAccess: [{ mediaTypeId: base.mediaTypeId, floorIds: [base.floorId] }],
  })
  const delivered = await createMedia(ctx, adminCookie, base, {
    identifier: 'DASH-1',
  })
  const link = await assignMedia(ctx, adminCookie, delivered, p1)
  await uploadResponsiva(ctx, adminCookie, link)

  const p2 = await createPerson(ctx, adminCookie, base, {
    firstName: 'Dos',
    email: 'dos@example.com',
  })
  await setPersonAccess(ctx, adminCookie, p2, {
    floorAccess: [{ mediaTypeId: base.mediaTypeId, floorIds: [base.floorId] }],
  })
  const pendingResponsiva = await createMedia(ctx, adminCookie, base, {
    identifier: 'DASH-2',
  })
  await assignMedia(ctx, adminCookie, pendingResponsiva, p2)
  await createMedia(ctx, adminCookie, base, { identifier: 'DASH-3' })

  const programmingType = await postId(ctx, adminCookie, '/api/media-types', {
    name: 'Tipo programable',
    buildingIds: [base.buildingId],
    requiresProgramming: true,
    requiresResponsiva: false,
  })
  const pendingProgramming = await postId(
    ctx,
    adminCookie,
    '/api/access-media',
    {
      mediaTypeId: programmingType,
      identifier: 'DASH-P1',
    },
  )
  await assignMedia(ctx, adminCookie, pendingProgramming, p1)
  const pendingDelivered = await createMedia(ctx, adminCookie, base, {
    identifier: 'DASH-4',
  })
  await assignMedia(ctx, adminCookie, pendingDelivered, p1)
}

async function seedOtherPeople(
  ctx: TestContext,
  adminCookie: string,
  base: BaseStructure,
  extra: ExtraStructure,
) {
  const p3 = await createPerson(ctx, adminCookie, base, {
    firstName: 'Tres',
    email: 'tres@example.com',
    buildingId: extra.buildingB,
    baseFloorId: extra.floorB,
    organizationalUnitId: extra.unitB,
  })
  await postId(ctx, adminCookie, '/api/access-media', {
    mediaTypeId: extra.mediaTypeB,
    identifier: 'DASH-B1',
  })
  const p4 = await createPerson(ctx, adminCookie, base, {
    firstName: 'Cuatro',
    email: 'cuatro@example.com',
  })
  const blocked = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${p4}/block`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(blocked, 200, 'block person')
  const p5 = await createPerson(ctx, adminCookie, base, {
    firstName: 'Cinco',
    email: 'cinco@example.com',
  })
  const p6 = await createPerson(ctx, adminCookie, base, {
    firstName: 'Seis',
    email: 'seis@example.com',
  })
  return { p3, p5, p6 }
}

export async function setupDashboardFixture(): Promise<DashboardFixture> {
  const filesDir = await mkdtemp(join(tmpdir(), 'nexa-dashboard-'))
  process.env.FILES_DIR = filesDir
  const ctx = await prepareTestDatabase()
  const adminCookie = await setupAdmin(ctx)
  const base = await createBaseStructure(ctx, adminCookie)
  const extra = await createExtraStructure(ctx, adminCookie)
  await seedPersonWithMedia(ctx, adminCookie, base)
  const { p5, p6 } = await seedOtherPeople(ctx, adminCookie, base, extra)
  const requester = await createScopedUser(ctx, adminCookie, {
    email: 'dash-requester@example.com',
    password: 'contraseña-dash-1',
    roleName: 'Solicitante dash',
    capabilities: ['tickets.create', 'tickets.view'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  return {
    ctx,
    filesDir,
    adminCookie,
    base,
    ...extra,
    p5,
    p6,
    requester,
  }
}

export async function closeDashboardFixture(
  fixture: DashboardFixture,
): Promise<void> {
  await fixture.ctx.close()
  await rm(fixture.filesDir, { recursive: true, force: true })
}
