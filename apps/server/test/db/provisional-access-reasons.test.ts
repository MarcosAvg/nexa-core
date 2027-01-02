import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  createBaseStructure,
  createPerson,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'
import {
  configureReferenceMediaTypes,
  createEntry,
  createReason,
  defaultReasonId,
} from './provisional-access-fixtures.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let reasonId: string

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-provisional-reason-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  reasonId = await defaultReasonId(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('corrige y elimina registros con manage y administra motivos', async () => {
  const person = await createPerson(ctx, adminCookie, base, {
    firstName: 'Rita',
    lastName: 'Luna',
    email: 'rita@example.com',
  })
  await configureReferenceMediaTypes(ctx, adminCookie, base.buildingId, [
    base.mediaTypeId,
  ])
  const reasonId2 = await createReason(ctx, adminCookie, 'Motivo de prueba')
  const duplicate = await ctx.app.inject({
    method: 'POST',
    url: '/api/provisional-access/reasons',
    headers: cookieHeaders(adminCookie),
    payload: { name: 'motivo de prueba' },
  })
  expect(duplicate.statusCode).toBe(409)

  const created = await createEntry(ctx, adminCookie, {
    personId: person,
    buildingId: base.buildingId,
    floorId: base.floorId,
    reasonId,
  })
  assertStatus(created, 201, 'create entry')
  const entryId = created.json<{ id: string }>().id
  const patched = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/provisional-access/entries/${entryId}`,
    headers: cookieHeaders(adminCookie),
    payload: { reasonId: reasonId2, comments: 'Corregido' },
  })
  assertStatus(patched, 200, 'patch entry')
  expect(patched.json()).toMatchObject({
    reasonId: reasonId2,
    comments: 'Corregido',
  })

  const inUse = await ctx.app.inject({
    method: 'DELETE',
    url: `/api/provisional-access/reasons/${reasonId2}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(inUse.statusCode).toBe(409)

  const removed = await ctx.app.inject({
    method: 'DELETE',
    url: `/api/provisional-access/entries/${entryId}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(removed, 204, 'delete entry')
  const deletedReason = await ctx.app.inject({
    method: 'DELETE',
    url: `/api/provisional-access/reasons/${reasonId2}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(deletedReason, 204, 'delete unused reason')
})
