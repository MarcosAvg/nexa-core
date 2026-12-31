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
  createBaseStructure,
  createPerson,
  personPayload,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

type ScopedUser = Awaited<ReturnType<typeof createScopedUser>>

export type ActionTicketsFixture = {
  ctx: TestContext
  filesDir: string
  adminCookie: string
  base: BaseStructure
  personId: string
  requester: ScopedUser
  viewer: ScopedUser
  attendee: ScopedUser
  personnelManager: ScopedUser
  mediaManager: ScopedUser
}

const scope = (base: BaseStructure) => [
  { kind: 'location' as const, id: base.buildingId },
]

async function seedRequesters(
  ctx: TestContext,
  adminCookie: string,
  base: BaseStructure,
) {
  const requester = await createScopedUser(ctx, adminCookie, {
    email: 'action-requester@example.com',
    password: 'contraseña-action-1',
    roleName: 'Solicitante acciones',
    capabilities: [
      'tickets.create',
      'tickets.view',
      'personnel.view',
      'media.view',
    ],
    scopeEntries: scope(base),
  })
  const viewer = await createScopedUser(ctx, adminCookie, {
    email: 'action-viewer@example.com',
    password: 'contraseña-action-2',
    roleName: 'Consulta acciones',
    capabilities: ['tickets.view', 'personnel.view', 'media.view'],
    scopeEntries: scope(base),
  })
  return { requester, viewer }
}

async function seedAttendees(
  ctx: TestContext,
  adminCookie: string,
  base: BaseStructure,
) {
  const attendee = await createScopedUser(ctx, adminCookie, {
    email: 'action-attendee@example.com',
    password: 'contraseña-action-3',
    roleName: 'Atiende sin gestion',
    capabilities: [
      'tickets.attend',
      'tickets.view',
      'personnel.view',
      'media.view',
    ],
    scopeEntries: scope(base),
  })
  const personnelManager = await createScopedUser(ctx, adminCookie, {
    email: 'action-personnel-manager@example.com',
    password: 'contraseña-action-4',
    roleName: 'Atiende personal',
    capabilities: [
      'tickets.attend',
      'tickets.view',
      'personnel.manage',
      'personnel.view',
      'media.view',
    ],
    scopeEntries: scope(base),
  })
  const mediaManager = await createScopedUser(ctx, adminCookie, {
    email: 'action-media-manager@example.com',
    password: 'contraseña-action-5',
    roleName: 'Atiende medios',
    capabilities: [
      'tickets.attend',
      'tickets.view',
      'media.manage',
      'media.view',
      'personnel.view',
    ],
    scopeEntries: scope(base),
  })
  return { attendee, personnelManager, mediaManager }
}

export async function setupActionTickets(): Promise<ActionTicketsFixture> {
  const filesDir = await mkdtemp(join(tmpdir(), 'nexa-action-tickets-'))
  process.env.FILES_DIR = filesDir
  const ctx = await prepareTestDatabase()
  const adminCookie = await setupAdmin(ctx)
  const base = await createBaseStructure(ctx, adminCookie)
  const personId = await createPerson(ctx, adminCookie, base, {
    access: {
      floorAccess: [
        { mediaTypeId: base.mediaTypeId, floorIds: [base.floorId] },
      ],
      specialAccessIds: [],
    },
  })
  const { requester, viewer } = await seedRequesters(ctx, adminCookie, base)
  const attendees = await seedAttendees(ctx, adminCookie, base)
  return {
    ctx,
    filesDir,
    adminCookie,
    base,
    personId,
    requester,
    viewer,
    ...attendees,
  }
}

export async function closeActionTickets(
  fixture: ActionTicketsFixture,
): Promise<void> {
  await fixture.ctx.close()
  await rm(fixture.filesDir, { recursive: true, force: true })
}

export function postPerson(
  fixture: ActionTicketsFixture,
  cookie: string,
  overrides: Record<string, unknown> = {},
) {
  return fixture.ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(cookie),
    payload: personPayload(fixture.base, overrides),
  })
}

export function actionRequest(
  fixture: ActionTicketsFixture,
  cookie: string,
  type: string,
  target: {
    personId?: string
    mediaId?: string
    data?: Record<string, unknown>
  },
) {
  const url = actionUrl(fixture, type, target)
  const method = type === 'modification' ? 'PATCH' : 'POST'
  const payload =
    type === 'creation'
      ? target.data
      : type === 'modification'
        ? (target.data ?? {})
        : type === 'termination' || type === 'replacement'
          ? target.data
          : type === 'failure_report'
            ? (target.data ?? {})
            : undefined
  return fixture.ctx.app.inject({
    method,
    url,
    headers: cookieHeaders(cookie),
    payload,
  })
}

function actionUrl(
  fixture: ActionTicketsFixture,
  type: string,
  target: { personId?: string; mediaId?: string },
): string {
  if (type === 'creation') return '/api/personnel'
  if (type === 'modification') return `/api/personnel/${target.personId}`
  if (type === 'block') return `/api/personnel/${target.personId}/block`
  if (type === 'termination') {
    return `/api/personnel/${target.personId}/terminate`
  }
  if (type === 'replacement') {
    return `/api/personnel/${target.personId}/replace-media`
  }
  return `/api/access-media/${target.mediaId}/failure-report`
}

export async function createTicketFromAction(
  fixture: ActionTicketsFixture,
  cookie: string,
  type: string,
  target: {
    personId?: string
    mediaId?: string
    data?: Record<string, unknown>
  },
): Promise<{ id: string; status: string; type: string }> {
  const response = await actionRequest(fixture, cookie, type, target)
  assertStatus(response, 202, `create ${type} ticket`)
  return response.json<{
    ticket: { id: string; status: string; type: string }
  }>().ticket
}

export async function postAdmin(
  fixture: ActionTicketsFixture,
  url: string,
  payload: Record<string, unknown>,
): Promise<string> {
  const response = await fixture.ctx.app.inject({
    method: 'POST',
    url,
    headers: cookieHeaders(fixture.adminCookie),
    payload,
  })
  assertStatus(response, 201, `POST ${url}`)
  return response.json<{ id: string }>().id
}
