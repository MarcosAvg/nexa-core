import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  get,
  seedFixture,
  type FilterExportFixture,
} from './filters-exports-fixtures.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let adminCookie: string
let f: FilterExportFixture

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  f = await seedFixture(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
})

describe('por entregar multi-valor', () => {
  it('filtra por edificio, piso, unidad y tipo de movimiento', async () => {
    const matching = await get(
      ctx,
      `/api/pending-deliveries?organizationalUnitId=${f.base.orgUnitId}&buildingId=${f.base.buildingId}&baseFloorId=${f.base.floorId}&origin=assignment`,
      adminCookie,
    )
    assertStatus(matching, 200, 'pending filters')
    expect(
      matching.json<{ items: Array<{ personId: string }> }>().items,
    ).toEqual([expect.objectContaining({ personId: f.anaId })])

    const excluded = await get(
      ctx,
      `/api/pending-deliveries?organizationalUnitId=${f.second.orgUnitId}`,
      adminCookie,
    )
    assertStatus(excluded, 200, 'pending excluded')
    expect(excluded.json<{ total: number }>().total).toBe(0)
  })
})

async function pendingStep(typeId: string, step: string) {
  const response = await get(
    ctx,
    `/api/pending-deliveries?mediaTypeId=${typeId}&step=${step}`,
    adminCookie,
  )
  assertStatus(response, 200, `pending step ${step}`)
  return response.json<{
    total: number
    items: Array<{ deliveries: Array<{ mediaId: string }> }>
  }>()
}

describe('por entregar por siguiente paso', () => {
  it('filtra programación pendiente y responsiva', async () => {
    const type = await ctx.app.inject({
      method: 'POST',
      url: '/api/media-types',
      headers: cookieHeaders(adminCookie),
      payload: {
        name: 'Tipo paso programación',
        buildingIds: [f.base.buildingId],
        requiresProgramming: true,
        requiresResponsiva: true,
      },
    })
    assertStatus(type, 201, 'create programming type')
    const typeId = type.json<{ id: string }>().id
    const media = await ctx.app.inject({
      method: 'POST',
      url: '/api/access-media',
      headers: cookieHeaders(adminCookie),
      payload: { mediaTypeId: typeId, identifier: 'STEP-PROG-1' },
    })
    assertStatus(media, 201, 'create media')
    const mediaId = media.json<{ id: string }>().id
    const assigned = await ctx.app.inject({
      method: 'POST',
      url: `/api/access-media/${mediaId}/assignments`,
      headers: cookieHeaders(adminCookie),
      payload: { personId: f.anaId },
    })
    assertStatus(assigned, 201, 'assign media')
    const assignmentId = assigned.json<{ id: string }>().id

    expect(await pendingStep(typeId, 'program')).toMatchObject({
      total: 1,
      items: [{ deliveries: [{ mediaId }] }],
    })
    expect((await pendingStep(typeId, 'responsiva')).total).toBe(0)
    const programmed = await ctx.app.inject({
      method: 'POST',
      url: `/api/assignments/${assignmentId}/program`,
      headers: cookieHeaders(adminCookie),
    })
    assertStatus(programmed, 200, 'program assignment')
    expect((await pendingStep(typeId, 'program')).total).toBe(0)
    expect(await pendingStep(typeId, 'responsiva')).toMatchObject({
      total: 1,
      items: [{ deliveries: [{ mediaId }] }],
    })
  })
})

describe('tiquets multi-valor', () => {
  it('filtra por búsqueda, tipo múltiple y edificio objetivo', async () => {
    const byPerson = await get(
      ctx,
      '/api/tickets?search=Exportable',
      adminCookie,
    )
    assertStatus(byPerson, 200, 'tickets search person')
    expect(
      byPerson.json<{ items: Array<{ id: string }> }>().items.map((i) => i.id),
    ).toContain(f.anaTicketId)

    const byFolio = await get(
      ctx,
      '/api/tickets?search=EXP-NORTE-1',
      adminCookie,
    )
    assertStatus(byFolio, 200, 'tickets search folio')
    expect(byFolio.json<{ total: number }>().total).toBe(1)

    const byType = await get(
      ctx,
      '/api/tickets?type=assignment,creation',
      adminCookie,
    )
    assertStatus(byType, 200, 'tickets multi type')
    expect(
      byType.json<{ items: Array<{ id: string; type: string }> }>().items,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: f.anaTicketId }),
        expect.objectContaining({ type: 'creation' }),
      ]),
    )

    const byBuilding = await get(
      ctx,
      `/api/tickets?buildingId=${f.base.buildingId}`,
      adminCookie,
    )
    assertStatus(byBuilding, 200, 'tickets building')
    const types = byBuilding
      .json<{ items: Array<{ type: string }> }>()
      .items.map((item) => item.type)
    expect(types).toContain('assignment')
    expect(types).toContain('creation')
  })
})
