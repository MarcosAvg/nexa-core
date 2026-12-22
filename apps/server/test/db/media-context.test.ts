import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createRole,
  createUser,
  login,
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

async function person(id: string) {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/personnel/${id}`,
    headers: cookieHeaders(adminCookie),
  })
  return response.json<{
    accessSituation: string
    floorAccess: Array<{ floorId: string; mediaTypeId: string }>
    specialAccesses: Array<{ specialAccessId: string }>
  }>()
}

it('expone asignación, pisos y accesos especiales del perfil', async () => {
  const holderId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Lucía',
    lastName: 'Rivera',
  })
  await setPersonAccess(
    ctx,
    adminCookie,
    holderId,
    [{ mediaTypeId: base.mediaTypeId, floorIds: [base.floorId] }],
    [base.specialAccessId],
  )
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-HOLDER',
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, holderId)
  const list = await ctx.app.inject({
    method: 'GET',
    url: '/api/access-media?page=1&pageSize=100',
    headers: cookieHeaders(adminCookie),
  })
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
  expect(
    personMedia.json<{
      items: Array<{ assignmentId: string; accessNodeIds: string[] }>
    }>().items,
  ).toEqual([
    expect.objectContaining({
      assignmentId,
      accessNodeIds: expect.arrayContaining([
        base.floorId,
        base.specialAccessId,
      ]),
    }),
  ])

  const people = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?search=Luc%C3%ADa',
    headers: cookieHeaders(adminCookie),
  })
  expect(
    people.json<{
      items: Array<{
        id: string
        floorAccess: Array<{ floorId: string }>
        specialAccesses: Array<{ specialAccessId: string }>
      }>
    }>().items,
  ).toContainEqual(
    expect.objectContaining({
      id: holderId,
      floorAccess: [expect.objectContaining({ floorId: base.floorId })],
      specialAccesses: [
        expect.objectContaining({ specialAccessId: base.specialAccessId }),
      ],
    }),
  )
})

it('conserva el perfil al reasignar y calcula el acceso con el nuevo perfil', async () => {
  const firstId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Primera',
  })
  const secondId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Segunda',
  })
  await setPersonAccess(ctx, adminCookie, firstId, [
    { mediaTypeId: base.mediaTypeId, floorIds: [base.floorId] },
  ])
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-REASSIGN',
  })
  const firstAssignment = await assignMedia(ctx, adminCookie, mediaId, firstId)
  await uploadResponsiva(ctx, adminCookie, firstAssignment)
  expect((await person(firstId)).accessSituation).toBe('complete')

  await ctx.app.inject({
    method: 'POST',
    url: `/api/assignments/${firstAssignment}/return`,
    headers: cookieHeaders(adminCookie),
  })
  const secondAssignment = await assignMedia(
    ctx,
    adminCookie,
    mediaId,
    secondId,
  )
  await uploadResponsiva(ctx, adminCookie, secondAssignment)
  expect((await person(secondId)).accessSituation).toBe('without_access')
})

it('exige personnel.manage y valida los accesos del perfil', async () => {
  const targetId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Permiso',
  })
  const invalid = await ctx.app.inject({
    method: 'PUT',
    url: `/api/personnel/${targetId}/access`,
    headers: cookieHeaders(adminCookie),
    payload: {
      floorAccess: [
        {
          mediaTypeId: base.mediaTypeId,
          floorIds: ['00000000-0000-4000-8000-000000000001'],
        },
      ],
      specialAccessIds: [],
    },
  })
  expect(invalid.statusCode).toBe(422)

  const viewerRole = await createRole(ctx, adminCookie, 'Lector personal', [
    'personnel.view',
  ])
  await createUser(ctx, adminCookie, {
    email: 'personnel-viewer@example.com',
    fullName: 'Lectora',
    password: 'contraseña-lectora-1',
    roleId: viewerRole,
  })
  const viewerCookie = await login(
    ctx,
    'personnel-viewer@example.com',
    'contraseña-lectora-1',
  )
  const forbidden = await ctx.app.inject({
    method: 'PUT',
    url: `/api/personnel/${targetId}/access`,
    headers: cookieHeaders(viewerCookie),
    payload: {
      floorAccess: [],
      specialAccessIds: [base.specialAccessId],
    },
  })
  expect(forbidden.statusCode).toBe(403)
})

it('actualiza datos, banderas y edificios del tipo; edita un medio retirado', async () => {
  const typeId = (
    await ctx.app.inject({
      method: 'POST',
      url: '/api/media-types',
      headers: cookieHeaders(adminCookie),
      payload: { name: 'Tipo editable', buildingIds: [base.buildingId] },
    })
  ).json<{ id: string }>().id
  const update = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/media-types/${typeId}`,
    headers: cookieHeaders(adminCookie),
    payload: { requiresProgramming: true, description: 'Actualizado' },
  })
  assertStatus(update, 200, 'update media type')
  expect(
    update.json<{ description: string; requiresProgramming: boolean }>(),
  ).toMatchObject({ description: 'Actualizado', requiresProgramming: true })

  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-RETIRED-EDIT',
  })
  await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${mediaId}/retire`,
    headers: cookieHeaders(adminCookie),
  })
  const edit = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(adminCookie),
    payload: { identifier: 'MED-RETIRED-EDIT-2' },
  })
  assertStatus(edit, 200, 'edit retired media')
})
