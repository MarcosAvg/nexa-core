import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, createScopedUser } from './api-helpers.js'
import {
  closeActionTickets,
  createTicketFromAction,
  postAdmin,
  postPerson,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'
import {
  assignMedia,
  createMedia,
  createPerson,
  personPayload,
  type BaseStructure,
} from './api-domain-helpers.js'

let fixture: ActionTicketsFixture

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

it('exige capacidad de módulo para atender y resolver', async () => {
  const { ctx, personId, requester, attendee, personnelManager } = fixture
  const block = await createTicketFromAction(
    fixture,
    requester.cookie,
    'block',
    { personId },
  )
  const noManage = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${block.id}/start`,
    headers: cookieHeaders(attendee.cookie),
  })
  expect(noManage.statusCode).toBe(403)

  const started = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${block.id}/start`,
    headers: cookieHeaders(personnelManager.cookie),
  })
  assertStatus(started, 200, 'start block')
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${block.id}/resolve`,
    headers: cookieHeaders(personnelManager.cookie),
    payload: { outcome: 'blocked' },
  })
  assertStatus(resolved, 200, 'resolve block')
})

it('exige capacidad de medios para atender y resolver fallas', async () => {
  const { ctx, adminCookie, base, requester, personnelManager, mediaManager } =
    fixture
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'FAIL-CAP',
  })
  const failure = await createTicketFromAction(
    fixture,
    requester.cookie,
    'failure_report',
    { mediaId },
  )
  const wrongModule = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${failure.id}/start`,
    headers: cookieHeaders(personnelManager.cookie),
  })
  expect(wrongModule.statusCode).toBe(403)

  const mediaStart = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${failure.id}/start`,
    headers: cookieHeaders(mediaManager.cookie),
  })
  assertStatus(mediaStart, 200, 'start failure')
  const mediaResolve = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${failure.id}/resolve`,
    headers: cookieHeaders(mediaManager.cookie),
    payload: { outcome: 'repaired' },
  })
  assertStatus(mediaResolve, 200, 'resolve failure')
})

it('limita comentarios a solicitante y personal que puede atender', async () => {
  const { ctx, personId, requester, viewer, personnelManager } = fixture
  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'block',
    { personId },
  )
  const forbidden = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/comments`,
    headers: cookieHeaders(viewer.cookie),
    payload: { body: 'Solo mirando' },
  })
  expect(forbidden.statusCode).toBe(403)

  const attendeeAllowed = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticket.id}/comments`,
    headers: cookieHeaders(personnelManager.cookie),
    payload: { body: 'En revisión' },
  })
  assertStatus(attendeeAllowed, 201, 'attendee comment')
})

it('no convierte en tiquet una acción directa fuera de alcance', async () => {
  const { ctx, adminCookie } = fixture
  const otherBuildingId = await postAdmin(fixture, '/api/buildings', {
    name: 'Edificio fuera de alcance',
  })
  const manager = await createScopedUser(ctx, adminCookie, {
    email: 'action-out-manager@example.com',
    password: 'contraseña-action-6',
    roleName: 'Gestor fuera',
    capabilities: [
      'personnel.manage',
      'personnel.view',
      'tickets.create',
      'tickets.view',
    ],
    scopeEntries: [{ kind: 'location', id: otherBuildingId }],
  })
  const before = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets?pageSize=100',
    headers: cookieHeaders(adminCookie),
  })
  const response = await postPerson(fixture, manager.cookie, {
    firstName: 'Fuera',
    lastName: 'Alcance',
    email: 'fuera.alcance@example.com',
  })
  expect(response.statusCode).toBe(404)
  const after = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets?pageSize=100',
    headers: cookieHeaders(adminCookie),
  })
  expect(after.json<{ total: number }>().total).toBe(
    before.json<{ total: number }>().total,
  )
})

it('oculta altas de tiquet fuera del alcance solicitado', async () => {
  const { ctx, adminCookie, base, requester } = fixture
  const otherBuildingId = await postAdmin(fixture, '/api/buildings', {
    name: 'Edificio ajeno altas',
  })
  const creation = await createTicketFromAction(
    fixture,
    requester.cookie,
    'creation',
    {
      data: personPayload(base, {
        firstName: 'Oculta',
        lastName: 'Alcance',
        email: 'oculta.alcance@example.com',
      }),
    },
  )
  const outsideManager = await createScopedUser(ctx, adminCookie, {
    email: 'creation-out@example.com',
    password: 'contraseña-action-7',
    roleName: 'Atiende altas fuera',
    capabilities: [
      'tickets.attend',
      'tickets.view',
      'personnel.manage',
      'personnel.view',
    ],
    scopeEntries: [{ kind: 'location', id: otherBuildingId }],
  })
  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/tickets?pageSize=100',
    headers: cookieHeaders(outsideManager.cookie),
  })
  const ids = list
    .json<{ items: Array<{ id: string }> }>()
    .items.map((item) => item.id)
  expect(ids).not.toContain(creation.id)
  const detail = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${creation.id}`,
    headers: cookieHeaders(outsideManager.cookie),
  })
  expect(detail.statusCode).toBe(404)
})

it('exige alcance sobre medio y persona al devolver una asignación', async () => {
  const { ctx, adminCookie, base } = fixture
  const otherBuildingId = await postAdmin(fixture, '/api/buildings', {
    name: 'Edificio persona ajena',
  })
  const otherFloorId = await postAdmin(fixture, '/api/floors', {
    buildingId: otherBuildingId,
    name: 'Piso ajeno',
  })
  const otherUnitId = await postAdmin(fixture, '/api/organizational-units', {
    unitTypeId: base.orgTypeId,
    name: 'Unidad ajena',
  })
  const otherBase: BaseStructure = {
    ...base,
    buildingId: otherBuildingId,
    floorId: otherFloorId,
    orgUnitId: otherUnitId,
  }
  const outsidePerson = await createPerson(ctx, adminCookie, otherBase, {
    firstName: 'Persona',
    lastName: 'Ajena',
    email: 'persona.ajena@example.com',
  })
  const typeId = await postAdmin(fixture, '/api/media-types', {
    name: 'Tipo alcance doble',
    buildingIds: [base.buildingId],
    requiresResponsiva: false,
    requiresProgramming: false,
  })
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'SCOPE-BOTH',
    mediaTypeId: typeId,
  })
  const assignmentId = await assignMedia(
    ctx,
    adminCookie,
    mediaId,
    outsidePerson,
  )
  const manager = await createScopedUser(ctx, adminCookie, {
    email: 'assignment-scope@example.com',
    password: 'contraseña-action-8',
    roleName: 'Gestor alcance medio',
    capabilities: ['media.manage', 'media.view'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  const response = await ctx.app.inject({
    method: 'POST',
    url: `/api/assignments/${assignmentId}/return`,
    headers: cookieHeaders(manager.cookie),
  })
  expect(response.statusCode).toBe(404)
})
