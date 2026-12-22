import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  assignMedia,
  createBaseStructure,
  createMedia,
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let adminCookie: string
let base: BaseStructure

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
})

it('expone la persona asignada en la lista y la asignación en el detalle de personal', async () => {
  const holderId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Lucía',
    lastName: 'Rivera',
  })
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-HOLDER',
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, holderId)
  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/access-media?page=1&pageSize=100',
    headers: cookieHeaders(adminCookie),
  })
  expect(list.statusCode).toBe(200)
  const item = list
    .json<{
      items: Array<{
        id: string
        assignedPersonId: string | null
        assignedPersonName: string | null
      }>
    }>()
    .items.find((media) => media.id === mediaId)
  expect(item).toMatchObject({
    assignedPersonId: holderId,
    assignedPersonName: 'Lucía Rivera',
  })

  const personMedia = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${holderId}/media`,
    headers: cookieHeaders(adminCookie),
  })
  expect(personMedia.statusCode).toBe(200)
  expect(
    personMedia.json<{ items: Array<{ assignmentId: string }> }>().items,
  ).toEqual([expect.objectContaining({ assignmentId })])

  const people = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?search=Luc%C3%ADa',
    headers: cookieHeaders(adminCookie),
  })
  expect(people.statusCode).toBe(200)
  expect(
    people.json<{
      items: Array<{
        id: string
        media: Array<{ mediaTypeName: string; status: string }>
      }>
    }>().items,
  ).toContainEqual(
    expect.objectContaining({
      id: holderId,
      media: [{ mediaTypeName: 'Tarjeta RFID', status: 'assigned' }],
    }),
  )
})

it('permite editar datos de un medio retirado sin cambiar sus permisos', async () => {
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-RETIRED-EDIT',
  })
  const retire = await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${mediaId}/retire`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(retire, 200, 'retire media')
  const samePermissions = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(adminCookie),
    payload: {
      identifier: 'MED-RETIRED-EDIT-2',
      permissionNodeIds: [base.buildingId],
    },
  })
  assertStatus(samePermissions, 200, 'edit retired media')
  const changedPermissions = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(adminCookie),
    payload: { permissionNodeIds: [base.floorId] },
  })
  expect(changedPermissions.statusCode).toBe(409)
})

it('actualiza datos y permisos del medio en una sola operación', async () => {
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-PERMS-EDIT',
  })
  const update = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(adminCookie),
    payload: {
      mediaTypeId: base.mediaTypeId,
      identifier: 'MED-PERMS-EDIT-2',
      permissionNodeIds: [base.buildingId, base.floorId],
    },
  })
  assertStatus(update, 200, 'update media with permissions')
  expect(
    update.json<{ identifier: string; permissionNodeIds: string[] }>(),
  ).toMatchObject({
    identifier: 'MED-PERMS-EDIT-2',
    permissionNodeIds: expect.arrayContaining([base.buildingId, base.floorId]),
  })
})
