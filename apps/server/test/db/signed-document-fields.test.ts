import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  assignMedia,
  createBaseStructure,
  createMedia,
  createPerson,
  uploadResponsiva,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let personId: string

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-mail-fields-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  personId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Ana',
    lastName: 'Pérez',
    employeeNumber: 'EMP-9',
  })
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('incluye datos de contacto, medio y unidad en el listado de responsivas', async () => {
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-9',
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, personId)
  const documentId = await uploadResponsiva(ctx, adminCookie, assignmentId)
  expect(documentId).toBeTruthy()

  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/signed-documents?personId=${personId}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, 'list signed documents')
  const item = response.json<{
    items: Array<{
      employeeNumber: string | null
      organizationalUnitName: string
      mediaTypeName: string
      mediaIdentifier: string | null
    }>
  }>().items[0]
  expect(item).toMatchObject({
    employeeNumber: 'EMP-9',
    organizationalUnitName: 'Dirección General',
    mediaTypeName: 'Tarjeta RFID',
    mediaIdentifier: 'MED-9',
  })
})

it('devuelve medio, folio y contacto al registrar la responsiva', async () => {
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-10',
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, personId)
  const response = await ctx.app.inject({
    method: 'POST',
    url: `/api/assignments/${assignmentId}/responsivas/uploaded`,
    headers: cookieHeaders(adminCookie),
    payload: {
      fileName: 'responsiva.pdf',
      contentBase64: Buffer.from('%PDF-1.4\n%%EOF\n').toString('base64'),
    },
  })
  assertStatus(response, 201, 'upload responsiva')
  expect(response.json()).toMatchObject({
    personName: 'Ana Pérez',
    personEmail: 'ana@example.com',
    employeeNumber: 'EMP-9',
    organizationalUnitName: 'Dirección General',
    mediaTypeName: 'Tarjeta RFID',
    mediaIdentifier: 'MED-10',
  })
})
