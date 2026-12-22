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
    authorizedAccessNodeIds: string[]
    effectiveAccessNodeIds: string[]
  }>()
}

it('expone la asignación y los accesos habilitables del perfil', async () => {
  const holderId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Lucía',
    lastName: 'Rivera',
  })
  await setPersonAccess(ctx, adminCookie, holderId, [
    base.buildingId,
    base.floorId,
  ])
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
    personMedia.json<{
      items: Array<{ assignmentId: string; accessNodeIds: string[] }>
    }>().items,
  ).toEqual([
    expect.objectContaining({
      assignmentId,
      accessNodeIds: expect.arrayContaining([base.buildingId, base.floorId]),
    }),
  ])
})

it('incluye medios y accesos autorizados en la lista de personal', async () => {
  const holderId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Lista',
    lastName: 'Perfil',
  })
  await setPersonAccess(ctx, adminCookie, holderId, [base.buildingId])
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-LIST-PROFILE',
  })
  await assignMedia(ctx, adminCookie, mediaId, holderId)
  const people = await ctx.app.inject({
    method: 'GET',
    url: '/api/personnel?search=Lista',
    headers: cookieHeaders(adminCookie),
  })
  expect(people.statusCode).toBe(200)
  expect(
    people.json<{
      items: Array<{
        id: string
        media: Array<{ mediaTypeName: string; status: string }>
        authorizedAccessNodeIds: string[]
      }>
    }>().items,
  ).toContainEqual(
    expect.objectContaining({
      id: holderId,
      media: [{ mediaTypeName: 'Tarjeta RFID', status: 'assigned' }],
      authorizedAccessNodeIds: [base.buildingId],
    }),
  )
})

it('conserva el perfil al reasignar y calcula el acceso con el nuevo perfil', async () => {
  const typeId = (
    await ctx.app.inject({
      method: 'POST',
      url: '/api/media-types',
      headers: cookieHeaders(adminCookie),
      payload: {
        name: 'Tipo con dos nodos',
        accessNodeIds: [base.buildingId, base.floorId],
      },
    })
  ).json<{ id: string }>().id
  const firstId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Primera',
  })
  const secondId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Segunda',
  })
  await setPersonAccess(ctx, adminCookie, firstId, [
    base.buildingId,
    base.floorId,
  ])
  await setPersonAccess(ctx, adminCookie, secondId, [base.buildingId])
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-REASSIGN',
    mediaTypeId: typeId,
  })
  const firstAssignment = await assignMedia(ctx, adminCookie, mediaId, firstId)
  await uploadResponsiva(ctx, adminCookie, firstAssignment)
  expect((await person(firstId)).effectiveAccessNodeIds).toEqual(
    [base.buildingId, base.floorId].sort(),
  )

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
  expect((await person(secondId)).effectiveAccessNodeIds).toEqual([
    base.buildingId,
  ])
})

it('exige personnel.manage para editar accesos y valida el control del nodo', async () => {
  const targetId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Permiso',
  })
  const invalid = await ctx.app.inject({
    method: 'PUT',
    url: `/api/personnel/${targetId}/access`,
    headers: cookieHeaders(adminCookie),
    payload: { accessNodeIds: [base.plainNodeId] },
  })
  expect(invalid.statusCode).toBe(422)
  expect(invalid.json()).toMatchObject({
    error: { code: 'invalid_access_node' },
  })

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
    payload: { accessNodeIds: [base.buildingId] },
  })
  expect(forbidden.statusCode).toBe(403)
})

it('actualiza datos y ámbito del tipo y conserva datos de un medio retirado', async () => {
  const typeId = (
    await ctx.app.inject({
      method: 'POST',
      url: '/api/media-types',
      headers: cookieHeaders(adminCookie),
      payload: { name: 'Tipo editable', accessNodeIds: [base.buildingId] },
    })
  ).json<{ id: string }>().id
  const update = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/media-types/${typeId}`,
    headers: cookieHeaders(adminCookie),
    payload: {
      description: 'Ámbito ampliado',
      accessNodeIds: [base.buildingId, base.floorId],
    },
  })
  assertStatus(update, 200, 'update media type scope')
  expect(
    update.json<{ description: string; accessNodeIds: string[] }>(),
  ).toMatchObject({
    description: 'Ámbito ampliado',
    accessNodeIds: expect.arrayContaining([base.buildingId, base.floorId]),
  })

  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-RETIRED-EDIT',
  })
  const retire = await ctx.app.inject({
    method: 'POST',
    url: `/api/access-media/${mediaId}/retire`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(retire, 200, 'retire media')
  const edit = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(adminCookie),
    payload: { identifier: 'MED-RETIRED-EDIT-2' },
  })
  assertStatus(edit, 200, 'edit retired media')
})
