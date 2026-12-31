import ExcelJS from 'exceljs'
import { expect } from 'vitest'

import type { TestContext } from './helpers.js'
import {
  assertStatus,
  cookieHeaders,
  createScopedUser,
  createTicket,
} from './api-helpers.js'
import {
  assignMedia,
  createBaseStructure,
  createMedia,
  createPerson,
  personPayload,
  setPersonAccess,
  type BaseStructure,
} from './api-domain-helpers.js'

export type FilterExportFixture = {
  base: BaseStructure
  second: {
    buildingId: string
    floorId: string
    orgUnitId: string
    mediaTypeId: string
  }
  anaId: string
  betoId: string
  blockedId: string
  baseMediaId: string
  availableMediaId: string
  secondMediaId: string
  anaTicketId: string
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

export async function get(ctx: TestContext, url: string, cookie: string) {
  return ctx.app.inject({
    method: 'GET',
    url,
    headers: cookieHeaders(cookie),
  })
}

export async function loadWorkbook(buffer: Buffer) {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(Uint8Array.from(buffer).buffer)
  return workbook
}

export function sheetValues(sheet: ExcelJS.Worksheet): string[][] {
  const rows: string[][] = []
  sheet.eachRow((row) => {
    rows.push(
      (row.values as ExcelJS.CellValue[])
        .slice(1)
        .map((value) =>
          value instanceof Date
            ? value.toISOString()
            : value === null || value === undefined
              ? ''
              : String(value),
        ),
    )
  })
  return rows
}

async function createSecondStructure(ctx: TestContext, cookie: string) {
  const buildingId = await postId(ctx, cookie, '/api/buildings', {
    name: 'Edificio Norte',
  })
  const orgUnitId = await postId(ctx, cookie, '/api/organizational-units', {
    name: 'Operaciones Norte',
  })
  const floorId = await postId(ctx, cookie, '/api/floors', {
    buildingId,
    name: 'Piso único',
  })
  const mediaTypeId = await postId(ctx, cookie, '/api/media-types', {
    name: 'Credencial Norte',
    buildingIds: [buildingId],
  })
  return { buildingId, floorId, orgUnitId, mediaTypeId }
}

async function createFixturePeople(
  ctx: TestContext,
  cookie: string,
  base: BaseStructure,
  second: FilterExportFixture['second'],
) {
  const anaId = await createPerson(ctx, cookie, base, {
    firstName: 'Ana',
    lastName: 'Exportable',
    email: 'ana.export@example.com',
  })
  const betoId = await createPerson(ctx, cookie, base, {
    firstName: 'Beto',
    lastName: 'Norteño',
    email: 'beto.norte@example.com',
    buildingId: second.buildingId,
    baseFloorId: second.floorId,
    organizationalUnitId: second.orgUnitId,
  })
  const blockedId = await createPerson(ctx, cookie, base, {
    firstName: 'Carla',
    lastName: 'Bloqueada',
    email: 'carla.bloqueada@example.com',
  })
  const block = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${blockedId}/block`,
    headers: cookieHeaders(cookie),
  })
  assertStatus(block, 200, 'block person')
  return { anaId, betoId, blockedId }
}

async function createFixtureTickets(
  ctx: TestContext,
  cookie: string,
  input: {
    base: BaseStructure
    media: { baseMediaId: string; secondMediaId: string }
    anaId: string
  },
): Promise<string> {
  const { base, media, anaId } = input
  const request = await ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${anaId}/assignment-request`,
    headers: cookieHeaders(cookie),
    payload: { mediaTypeId: base.mediaTypeId },
  })
  assertStatus(request, 202, 'assignment request ticket')
  const failure = await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${media.secondMediaId}/failure-report`,
    headers: cookieHeaders(cookie),
    payload: { description: 'No lee' },
  })
  assertStatus(failure, 202, 'failure ticket')
  const requester = await createScopedUser(ctx, cookie, {
    email: 'creator.export@example.com',
    password: 'contraseña-export-1',
    roleName: 'Creador export',
    capabilities: ['tickets.create'],
    scopeEntries: [{ kind: 'location', id: base.buildingId }],
  })
  const creation = await createTicket(ctx, requester.cookie, {
    type: 'creation',
    requestData: personPayload(base, {
      firstName: 'Carla',
      lastName: 'Solicitada',
      email: 'carla.solicitada@example.com',
    }),
  })
  expect(creation.status).toBe('open')
  return request.json<{ ticket: { id: string } }>().ticket.id
}

export async function seedFixture(
  ctx: TestContext,
  adminCookie: string,
): Promise<FilterExportFixture> {
  const base = await createBaseStructure(ctx, adminCookie)
  const second = await createSecondStructure(ctx, adminCookie)
  const people = await createFixturePeople(ctx, adminCookie, base, second)
  const baseMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'EXP-BASE-1',
  })
  const availableMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'EXP-BASE-2',
  })
  const secondMediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'EXP-NORTE-1',
    mediaTypeId: second.mediaTypeId,
  })
  await assignMedia(ctx, adminCookie, baseMediaId, people.anaId)
  await setPersonAccess(ctx, adminCookie, people.anaId, {
    floorAccess: [{ mediaTypeId: base.mediaTypeId, floorIds: [base.floorId] }],
    specialAccess: [
      {
        mediaTypeId: base.mediaTypeId,
        specialAccessIds: [base.specialAccessId],
      },
    ],
  })
  const anaTicketId = await createFixtureTickets(ctx, adminCookie, {
    base,
    media: { baseMediaId, secondMediaId },
    anaId: people.anaId,
  })
  return {
    base,
    second,
    ...people,
    baseMediaId,
    availableMediaId,
    secondMediaId,
    anaTicketId,
  }
}
