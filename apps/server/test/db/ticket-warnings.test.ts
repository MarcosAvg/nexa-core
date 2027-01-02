import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import {
  closeActionTickets,
  createTicketFromAction,
  setupActionTickets,
  type ActionTicketsFixture,
} from './action-ticket-fixtures.js'
import { assignMedia, createMedia, createPerson } from './api-domain-helpers.js'

let fixture: ActionTicketsFixture

beforeAll(async () => {
  fixture = await setupActionTickets()
})

afterAll(async () => {
  await closeActionTickets(fixture)
})

it('avisa cuando ya existe un tiquet abierto del mismo tipo y destino', async () => {
  const { ctx, personId, requester } = fixture
  const payload = {
    type: 'block',
    targetPersonId: personId,
  }
  const first = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/block`,
    headers: cookieHeaders(requester.cookie),
  })
  assertStatus(first, 202, 'first block ticket')
  const firstId = first.json<{ ticket: { id: string } }>().ticket.id
  expect(first.json<{ duplicates: unknown[] }>().duplicates).toHaveLength(0)

  const second = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/block`,
    headers: cookieHeaders(requester.cookie),
    payload,
  })
  assertStatus(second, 202, 'second block ticket')
  const duplicates = second.json<{
    duplicates: Array<{ id: string; status: string }>
  }>().duplicates
  expect(duplicates).toHaveLength(1)
  expect(duplicates[0]?.id).toBe(firstId)
})

it('avisa si el cambio ya está aplicado y permite resolver sin cambio', async () => {
  const { ctx, adminCookie, personId, requester } = fixture
  const created = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/block`,
    headers: cookieHeaders(requester.cookie),
  })
  assertStatus(created, 202, 'create block ticket')
  const ticketId = created.json<{ ticket: { id: string } }>().ticket.id

  const directBlock = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${personId}/block`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(directBlock, 200, 'direct block')

  const detail = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticketId}`,
    headers: cookieHeaders(requester.cookie),
  })
  const warnings = detail.json<{ warnings: string[] }>().warnings
  expect(warnings.some((warning) => warning.includes('bloqueada'))).toBe(true)

  const start = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/start`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(start, 200, 'start ticket')
  const resolved = await ctx.app.inject({
    method: 'POST',
    url: `/api/tickets/${ticketId}/resolve`,
    headers: cookieHeaders(adminCookie),
    payload: { outcome: 'blocked', note: 'Ya estaba bloqueada' },
  })
  assertStatus(resolved, 200, 'resolve already applied')
  expect(
    resolved.json<{ resolutionData: { alreadyApplied?: boolean } }>()
      .resolutionData.alreadyApplied,
  ).toBe(true)
  expect(resolved.json<{ warnings: string[] }>().warnings).toHaveLength(0)
})

it('avisa persona no activa en tiquet de reposición', async () => {
  const { ctx, adminCookie, base, requester } = fixture
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Reposición',
    lastName: 'Inactiva',
    email: 'reposicion.inactiva@example.com',
  })
  const oldMedia = await createMedia(ctx, adminCookie, base, {
    identifier: 'WARN-OLD',
  })
  const replacementMedia = await createMedia(ctx, adminCookie, base, {
    identifier: 'WARN-NEW',
  })
  await createMedia(ctx, adminCookie, base, { identifier: 'WARN-ALT' })
  await assignMedia(ctx, adminCookie, oldMedia, person)
  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'replacement',
    {
      personId: person,
      data: {
        oldMediaId: oldMedia,
        replacementMediaId: replacementMedia,
        oldMediaAction: 'return',
      },
    },
  )
  const block = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${person}/block`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(block, 200, 'block person directly')
  const detail = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticket.id}`,
    headers: cookieHeaders(requester.cookie),
  })
  assertStatus(detail, 200, 'ticket detail')
  expect(
    detail
      .json<{ warnings: string[] }>()
      .warnings.includes('La persona no está activa.'),
  ).toBe(true)
})

it('avisa medio sin asignar en reporte de falla', async () => {
  const { ctx, adminCookie, base, requester } = fixture
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'WARN-UNASSIGNED',
  })
  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'failure_report',
    { mediaId, data: { description: 'No abre' } },
  )
  const detail = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticket.id}`,
    headers: cookieHeaders(requester.cookie),
  })
  assertStatus(detail, 200, 'ticket detail')
  expect(
    detail
      .json<{ warnings: string[] }>()
      .warnings.some((warning) =>
        warning.includes(
          'no está asignado a una persona activa; no se puede reponer.',
        ),
      ),
  ).toBe(true)
})

it('avisa medio anterior desasignado en reposición sin reemplazo', async () => {
  const { ctx, adminCookie, base, requester } = fixture
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Reposición',
    lastName: 'Desasignada',
    email: 'reposicion.desasignada@example.com',
  })
  const oldMedia = await createMedia(ctx, adminCookie, base, {
    identifier: 'WARN-RETURNED',
  })
  const assignmentId = await assignMedia(ctx, adminCookie, oldMedia, person)
  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'replacement',
    { personId: person, data: { oldMediaId: oldMedia, reason: 'loss' } },
  )
  const returned = await ctx.app.inject({
    method: 'POST',
    url: `/api/assignments/${assignmentId}/return`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(returned, 200, 'return assignment')
  const detail = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticket.id}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(detail, 200, 'ticket detail')
  expect(detail.json<{ warnings: string[] }>().warnings).toContain(
    'El medio solicitado ya no está asignado a la persona.',
  )
})

it('avisa medio dado de baja en reporte de falla', async () => {
  const { ctx, adminCookie, base, requester } = fixture
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'WARN-RETIRED',
  })
  const retire = await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${mediaId}/retire`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(retire, 200, 'retire media')
  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'failure_report',
    { mediaId, data: { description: 'No abre' } },
  )
  const detail = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticket.id}`,
    headers: cookieHeaders(requester.cookie),
  })
  assertStatus(detail, 200, 'ticket detail')
  expect(
    detail
      .json<{ warnings: string[] }>()
      .warnings.includes('El medio ya está dado de baja.'),
  ).toBe(true)
})

it('avisa alta con nombre similar a una persona existente', async () => {
  const { ctx, adminCookie, base, requester } = fixture
  await createPerson(ctx, adminCookie, base, {
    firstName: 'Ramiro',
    lastName: 'Solís',
    email: 'ramiro.solis@example.com',
  })
  const ticket = await createTicketFromAction(
    fixture,
    requester.cookie,
    'creation',
    {
      data: {
        firstName: 'Ramiri',
        lastName: 'Solís',
        email: 'ramiri.solis@example.com',
        organizationalUnitId: base.orgUnitId,
        areaTeam: 'Seguridad',
        position: 'Guardia',
        buildingId: base.buildingId,
        baseFloorId: base.floorId,
        scheduleStartTime: '08:00',
        scheduleEndTime: '17:00',
        scheduleId: base.scheduleId,
      },
    },
  )
  const detail = await ctx.app.inject({
    method: 'GET',
    url: `/api/tickets/${ticket.id}`,
    headers: cookieHeaders(requester.cookie),
  })
  assertStatus(detail, 200, 'ticket detail')
  expect(detail.json<{ warnings: string[] }>().warnings).toContain(
    'Ya existe una persona con datos similares; revisa si el alta ya fue aplicada.',
  )
})
