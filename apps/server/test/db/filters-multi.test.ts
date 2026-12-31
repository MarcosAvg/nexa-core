import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { assertStatus, setupAdmin } from './api-helpers.js'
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

describe('personal multi-valor', () => {
  it('filtra por edificios, estado y tipo de medio', async () => {
    const multiBuilding = await get(
      ctx,
      `/api/personnel?buildingId=${f.base.buildingId},${f.second.buildingId}`,
      adminCookie,
    )
    assertStatus(multiBuilding, 200, 'personnel multi building')
    const allIds = multiBuilding
      .json<{ items: Array<{ id: string }> }>()
      .items.map((item) => item.id)
    expect(allIds).toEqual(
      expect.arrayContaining([f.anaId, f.betoId, f.blockedId]),
    )

    const active = await get(
      ctx,
      '/api/personnel?administrativeStatus=active',
      adminCookie,
    )
    assertStatus(active, 200, 'personnel active')
    expect(
      active.json<{ items: Array<{ id: string }> }>().items.map((i) => i.id),
    ).not.toContain(f.blockedId)

    const byMedia = await get(
      ctx,
      `/api/personnel?mediaTypeId=${f.base.mediaTypeId}`,
      adminCookie,
    )
    assertStatus(byMedia, 200, 'personnel by media')
    const ids = byMedia
      .json<{ items: Array<{ id: string }> }>()
      .items.map((i) => i.id)
    expect(ids).toContain(f.anaId)
    expect(ids).not.toContain(f.blockedId)
  })
})

describe('medios multi-valor', () => {
  it('filtra por estados múltiples y unidad', async () => {
    const listed = await get(
      ctx,
      `/api/access-media?status=available,assigned&mediaTypeId=${f.base.mediaTypeId}`,
      adminCookie,
    )
    assertStatus(listed, 200, 'media multi status')
    const ids = listed
      .json<{ items: Array<{ id: string }> }>()
      .items.map((item) => item.id)
    expect(ids).toEqual(
      expect.arrayContaining([f.baseMediaId, f.availableMediaId]),
    )
    expect(ids).not.toContain(f.secondMediaId)

    const byUnit = await get(
      ctx,
      `/api/access-media?organizationalUnitId=${f.second.orgUnitId}`,
      adminCookie,
    )
    assertStatus(byUnit, 200, 'media by unit')
    expect(byUnit.json<{ total: number }>().total).toBe(0)
  })
})
