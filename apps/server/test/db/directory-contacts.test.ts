import { randomUUID } from 'node:crypto'

import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createScopedUser,
  setupAdmin,
} from './api-helpers.js'
import {
  addDirectoryContact,
  clearDirectory,
  directoryDelete,
  directoryGet,
  listDirectory,
  type DirectoryContactJson,
} from './directory-test-helpers.js'
import { seedFixture } from './filters-exports-fixtures.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let adminCookie: string
let f: Awaited<ReturnType<typeof seedFixture>>

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  f = await seedFixture(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
})

beforeEach(async () => {
  await clearDirectory(ctx, adminCookie)
})

async function setAnaPhone() {
  const response = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${f.anaId}`,
    headers: cookieHeaders(adminCookie),
    payload: { phone: '812 020 1182' },
  })
  assertStatus(response, 200, 'set Ana phone')
}

it('agrega contactos, rechaza duplicados y audita una sola alta', async () => {
  await setAnaPhone()
  const initialAudit = await directoryGet(
    ctx,
    adminCookie,
    `/api/audit-events?entityType=directory_contact&entityId=${f.anaId}`,
  )
  assertStatus(initialAudit, 200, 'audit before add')
  const initialCreated = initialAudit
    .json<{ items: Array<{ action: string }> }>()
    .items.filter((item) => item.action === 'created').length
  const created = await addDirectoryContact(ctx, adminCookie, f.anaId)
  assertStatus(created, 201, 'add Ana')
  const contact = created.json<DirectoryContactJson>()
  expect(contact).toMatchObject({
    personId: f.anaId,
    firstName: 'Ana',
    lastName: 'Exportable',
    email: 'ana.export@example.com',
    phone: '812 020 1182',
    organizationalUnitName: 'Dirección General',
    buildingName: 'Edificio Central',
    baseFloorName: 'Piso 1',
  })

  const duplicate = await addDirectoryContact(ctx, adminCookie, f.anaId)
  assertStatus(duplicate, 409, 'duplicate contact')
  expect(duplicate.json<{ error: { code: string } }>().error.code).toBe(
    'already_in_directory',
  )

  const audit = await directoryGet(
    ctx,
    adminCookie,
    `/api/audit-events?entityType=directory_contact&entityId=${f.anaId}`,
  )
  assertStatus(audit, 200, 'audit duplicate')
  const items = audit.json<{ items: Array<{ action: string }> }>().items
  expect(items.filter((item) => item.action === 'created')).toHaveLength(
    initialCreated + 1,
  )
})

it('lista, busca y filtra contactos por unidad y edificio', async () => {
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.anaId),
    201,
    'add Ana',
  )
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.betoId),
    201,
    'add Beto',
  )

  const list = await listDirectory(ctx, adminCookie)
  expect(list.total).toBe(2)
  expect(list.items.map((item) => item.firstName)).toEqual(['Ana', 'Beto'])
  expect(list.items[0]).toMatchObject({
    organizationalUnitName: 'Dirección General',
    buildingName: 'Edificio Central',
    baseFloorName: 'Piso 1',
  })
  expect(list.items[1]).toMatchObject({
    organizationalUnitName: 'Operaciones Norte',
    buildingName: 'Edificio Norte',
    baseFloorName: 'Piso único',
  })

  const search = await listDirectory(ctx, adminCookie, '?search=ana.export')
  expect(search.items.map((item) => item.firstName)).toEqual(['Ana'])

  const byUnit = await listDirectory(
    ctx,
    adminCookie,
    `?organizationalUnitId=${f.second.orgUnitId}`,
  )
  expect(byUnit.items.map((item) => item.firstName)).toEqual(['Beto'])

  const byBuilding = await listDirectory(
    ctx,
    adminCookie,
    `?buildingId=${f.base.buildingId}`,
  )
  expect(byBuilding.items.map((item) => item.firstName)).toEqual(['Ana'])
})

it('lista correos con filtros y sin duplicados', async () => {
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.anaId),
    201,
    'add Ana',
  )
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.betoId),
    201,
    'add Beto',
  )

  const emails = await directoryGet(
    ctx,
    adminCookie,
    '/api/directory-contacts/emails',
  )
  assertStatus(emails, 200, 'list emails')
  expect(emails.json<{ emails: string[] }>().emails).toEqual([
    'ana.export@example.com',
    'beto.norte@example.com',
  ])

  const baseEmails = await directoryGet(
    ctx,
    adminCookie,
    `/api/directory-contacts/emails?buildingId=${f.base.buildingId}`,
  )
  assertStatus(baseEmails, 200, 'list base emails')
  expect(baseEmails.json<{ emails: string[] }>().emails).toEqual([
    'ana.export@example.com',
  ])
})

it('elimina contactos y registra auditoría legible', async () => {
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.anaId),
    201,
    'add Ana',
  )
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.betoId),
    201,
    'add Beto',
  )

  const removed = await directoryDelete(ctx, adminCookie, f.anaId)
  assertStatus(removed, 204, 'remove Ana')
  expect((await listDirectory(ctx, adminCookie)).total).toBe(1)
  assertStatus(
    await directoryDelete(ctx, adminCookie, f.anaId),
    404,
    'remove again',
  )

  const audit = await directoryGet(
    ctx,
    adminCookie,
    '/api/audit-events?entityType=directory_contact',
  )
  assertStatus(audit, 200, 'audit contacts')
  const items = audit.json<{
    items: Array<{
      entityId: string
      entityLabel: string | null
      action: string
    }>
  }>().items
  const anaEvents = items.filter((item) => item.entityId === f.anaId)
  expect(anaEvents.some((item) => item.action === 'created')).toBe(true)
  expect(anaEvents.some((item) => item.action === 'deleted')).toBe(true)
  expect(anaEvents.every((item) => item.entityLabel === 'Ana Exportable')).toBe(
    true,
  )
  expect(
    items.some(
      (item) => item.entityId === f.betoId && item.action === 'created',
    ),
  ).toBe(true)
})

it('permite consultar a un visor de su alcance y rechaza mutaciones', async () => {
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.anaId),
    201,
    'add Ana',
  )
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.betoId),
    201,
    'add Beto',
  )

  const viewer = await createScopedUser(ctx, adminCookie, {
    email: 'viewer.directory@example.com',
    password: 'contraseña-directorio-1',
    roleName: 'Visor directorio',
    capabilities: ['personnel.view'],
    scopeEntries: [{ kind: 'location', id: f.base.buildingId }],
  })

  const list = await listDirectory(ctx, viewer.cookie)
  expect(list.items.map((item) => item.personId)).toEqual([f.anaId])
  const emails = await directoryGet(
    ctx,
    viewer.cookie,
    '/api/directory-contacts/emails',
  )
  assertStatus(emails, 200, 'viewer emails')
  expect(emails.json<{ emails: string[] }>().emails).toEqual([
    'ana.export@example.com',
  ])
  assertStatus(
    await addDirectoryContact(ctx, viewer.cookie, f.betoId),
    403,
    'viewer cannot add',
  )
  assertStatus(
    await directoryDelete(ctx, viewer.cookie, f.anaId),
    403,
    'viewer cannot remove',
  )
})

it('aplica alcance de personal al agregar y quitar', async () => {
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.anaId),
    201,
    'add Ana',
  )
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.betoId),
    201,
    'add Beto',
  )

  const manager = await createScopedUser(ctx, adminCookie, {
    email: 'manager.directory@example.com',
    password: 'contraseña-directorio-2',
    roleName: 'Gestor directorio',
    capabilities: ['personnel.view', 'personnel.manage'],
    scopeEntries: [{ kind: 'location', id: f.base.buildingId }],
  })

  assertStatus(
    await addDirectoryContact(ctx, manager.cookie, f.betoId),
    404,
    'manager cannot add out of scope',
  )
  assertStatus(
    await directoryDelete(ctx, manager.cookie, f.betoId),
    404,
    'manager cannot remove out of scope',
  )
  assertStatus(
    await directoryDelete(ctx, manager.cookie, f.anaId),
    204,
    'manager removes in-scope contact',
  )
})

it('rechaza persona inexistente y conserva alta sin teléfono', async () => {
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, randomUUID()),
    404,
    'add missing person',
  )

  const created = await addDirectoryContact(ctx, adminCookie, f.blockedId)
  assertStatus(created, 201, 'add contact without phone')
  expect(created.json<DirectoryContactJson>().phone).toBeNull()

  const emails = await directoryGet(
    ctx,
    adminCookie,
    '/api/directory-contacts/emails',
  )
  assertStatus(emails, 200, 'emails include contact without phone')
  expect(emails.json<{ emails: string[] }>().emails).toContain(
    'carla.bloqueada@example.com',
  )
  assertStatus(
    await directoryDelete(ctx, adminCookie, f.blockedId),
    204,
    'remove contact without phone',
  )
})
