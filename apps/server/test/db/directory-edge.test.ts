import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  addDirectoryContact,
  clearDirectory,
  directoryDelete,
  directoryGet,
  listDirectory,
} from './directory-test-helpers.js'
import {
  loadWorkbook,
  seedFixture,
  sheetValues,
} from './filters-exports-fixtures.js'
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

async function patchPerson(personId: string, payload: Record<string, unknown>) {
  const response = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${personId}`,
    headers: cookieHeaders(adminCookie),
    payload,
  })
  assertStatus(response, 200, 'patch person')
}

async function createdEventsFor(personId: string): Promise<number> {
  const response = await directoryGet(
    ctx,
    adminCookie,
    `/api/audit-events?entityType=directory_contact&entityId=${personId}`,
  )
  assertStatus(response, 200, 'audit events')
  return response
    .json<{ items: Array<{ action: string }> }>()
    .items.filter((item) => item.action === 'created').length
}

it('no duplica pertenencia ni auditoría con altas simultáneas', async () => {
  const before = await createdEventsFor(f.anaId)
  const responses = await Promise.all([
    addDirectoryContact(ctx, adminCookie, f.anaId),
    addDirectoryContact(ctx, adminCookie, f.anaId),
  ])
  const statuses = responses.map((response) => response.statusCode).sort()
  expect(statuses).toEqual([201, 409])
  expect((await listDirectory(ctx, adminCookie)).total).toBe(1)
  expect(await createdEventsFor(f.anaId)).toBe(before + 1)
})

it('combina filtros con AND, pagina en orden y busca por nombre y teléfono', async () => {
  await patchPerson(f.anaId, { phone: '812 020 1182' })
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
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.blockedId),
    201,
    'add Carla',
  )

  const page1 = await listDirectory(ctx, adminCookie, '?pageSize=1&page=1')
  expect(page1.total).toBe(3)
  expect(page1.items.map((item) => item.firstName)).toEqual(['Carla'])
  const page2 = await listDirectory(ctx, adminCookie, '?pageSize=1&page=2')
  expect(page2.total).toBe(3)
  expect(page2.items.map((item) => item.firstName)).toEqual(['Ana'])

  const byName = await listDirectory(ctx, adminCookie, '?search=beto')
  expect(byName.items.map((item) => item.personId)).toEqual([f.betoId])
  const byPhone = await listDirectory(ctx, adminCookie, '?search=812%20020')
  expect(byPhone.items.map((item) => item.personId)).toEqual([f.anaId])

  const matching = await listDirectory(
    ctx,
    adminCookie,
    `?buildingId=${f.base.buildingId}&organizationalUnitId=${f.base.orgUnitId}`,
  )
  expect(matching.total).toBe(2)
  const contradictory = await listDirectory(
    ctx,
    adminCookie,
    `?buildingId=${f.base.buildingId}&organizationalUnitId=${f.second.orgUnitId}`,
  )
  expect(contradictory.total).toBe(0)
})

it('usa guiones al exportar sin contacto y omite correos vacíos', async () => {
  await patchPerson(f.blockedId, { email: null })
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.blockedId),
    201,
    'add contact without phone or email',
  )
  const emails = await directoryGet(
    ctx,
    adminCookie,
    '/api/directory-contacts/emails',
  )
  assertStatus(emails, 200, 'emails without email')
  expect(emails.json<{ emails: string[] }>().emails).toEqual([])

  const exported = await directoryGet(
    ctx,
    adminCookie,
    '/api/directory-contacts/export',
  )
  assertStatus(exported, 200, 'export without phone or email')
  const workbook = await loadWorkbook(exported.rawPayload)
  const sheet = workbook.getWorksheet('Directorio de contactos')
  if (!sheet) throw new Error('Expected directorio worksheet')
  const rows = sheetValues(sheet).slice(4)
  expect(rows).toHaveLength(1)
  expect(rows[0]?.join(' ')).toContain('—')
  expect(rows[0]?.join(' ')).not.toContain('@')
  assertStatus(
    await directoryDelete(ctx, adminCookie, f.blockedId),
    204,
    'cleanup',
  )
})
