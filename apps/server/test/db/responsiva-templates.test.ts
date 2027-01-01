import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createRole,
  createScopedUser,
  createUser,
  login,
  setupAdmin,
} from './api-helpers.js'
import {
  assignMedia,
  createBaseStructure,
  createMedia,
  createPerson,
  TINY_PNG_BASE64,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure
let personId: string
let linkedTemplateId: string

const TEMPLATE_CONTENT =
  'Yo {nombre}, con número de empleado {numEmpleado}, adscrito a {dependencia}, recibo el medio {folio} ({tipo}) el {fecha}.\n\n' +
  'Extra: {extra}. Organización: {organizacion}. Ciudad: {ciudad}. Monto: {monto}. **Texto en negrita**.'

const SETTINGS = {
  organizationName: 'Institución Prueba',
  city: 'Monterrey',
  replacementCost: '$300.00',
  timezone: 'America/Monterrey',
  qrEmailSubject: 'Pase temporal de {nombre}',
  qrEmailBody: 'Hola {nombre},\n\nAdjunto tu pase temporal.',
  responsivaEmailSubject: 'Responsiva de {nombre}',
  responsivaEmailBody: 'Hola {nombre},\n\nAdjunto tu responsiva.',
}

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-responsiva-templates-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
  personId = await createPerson(ctx, adminCookie, base, {
    firstName: 'Ana',
    lastName: 'Pérez',
    employeeNumber: 'EMP-77',
  })
  const settings = await ctx.app.inject({
    method: 'PUT',
    url: '/api/instance-settings',
    headers: cookieHeaders(adminCookie),
    payload: SETTINGS,
  })
  assertStatus(settings, 200, 'update instance settings')
  const template = await ctx.app.inject({
    method: 'POST',
    url: '/api/document-templates',
    headers: cookieHeaders(adminCookie),
    payload: {
      name: 'Responsiva automática',
      content: TEMPLATE_CONTENT,
      mediaTypeId: base.mediaTypeId,
    },
  })
  assertStatus(template, 201, 'create linked template')
  linkedTemplateId = template.json<{ id: string }>().id
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

async function mediaStatus(mediaId: string): Promise<string> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/access-media/${mediaId}`,
    headers: cookieHeaders(adminCookie),
  })
  return response.json<{ status: string }>().status
}

async function createTemplate(payload: Record<string, unknown>) {
  return ctx.app.inject({
    method: 'POST',
    url: '/api/document-templates',
    headers: cookieHeaders(adminCookie),
    payload,
  })
}

async function preview(
  assignmentId: string,
  templateId: string,
  content: Record<string, string> = {},
  cookie = adminCookie,
) {
  return ctx.app.inject({
    method: 'POST',
    url: `/api/assignments/${assignmentId}/responsivas/preview`,
    headers: cookieHeaders(cookie),
    payload: { templateId, content },
  })
}

async function newAssignment(identifier: string): Promise<string> {
  const mediaId = await createMedia(ctx, adminCookie, base, { identifier })
  return assignMedia(ctx, adminCookie, mediaId, personId)
}

async function signedDocuments(assignmentId: string) {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/signed-documents?assignmentId=${assignmentId}`,
    headers: cookieHeaders(adminCookie),
  })
  return response.json<{
    total: number
    items: Array<{
      id: string
      content: Record<string, string>
      fileName: string
    }>
  }>()
}

it('guarda ajustes de instancia y protege su actualización', async () => {
  const read = await ctx.app.inject({
    method: 'GET',
    url: '/api/instance-settings',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(read, 200, 'get instance settings')
  expect(read.json()).toEqual(SETTINGS)

  const viewerRole = await createRole(ctx, adminCookie, 'Lee ajustes', [
    'catalogs.view',
  ])
  await createUser(ctx, adminCookie, {
    email: 'settings-viewer@example.com',
    fullName: 'Lector de ajustes',
    password: 'contraseña-ajustes-1',
    roleId: viewerRole,
    hasGlobalScope: true,
  })
  const viewerCookie = await login(
    ctx,
    'settings-viewer@example.com',
    'contraseña-ajustes-1',
  )
  const viewerRead = await ctx.app.inject({
    method: 'GET',
    url: '/api/instance-settings',
    headers: cookieHeaders(viewerCookie),
  })
  expect(viewerRead.statusCode).toBe(200)
  const viewerWrite = await ctx.app.inject({
    method: 'PUT',
    url: '/api/instance-settings',
    headers: cookieHeaders(viewerCookie),
    payload: { city: 'Saltillo' },
  })
  expect(viewerWrite.statusCode).toBe(403)
  const invalidTimezone = await ctx.app.inject({
    method: 'PUT',
    url: '/api/instance-settings',
    headers: cookieHeaders(adminCookie),
    payload: { timezone: 'No/Existe' },
  })
  expect(invalidTimezone.statusCode).toBe(400)
})

it('valida el vínculo de plantilla y no persiste la vista previa', async () => {
  const duplicate = await createTemplate({
    name: 'Otra del mismo tipo',
    content: 'Texto {nombre}',
    mediaTypeId: base.mediaTypeId,
  })
  expect(duplicate.statusCode).toBe(409)
  expect(duplicate.json()).toMatchObject({
    error: { code: 'media_type_taken' },
  })

  const invalidType = await createTemplate({
    name: 'Tipo inexistente',
    content: 'Texto {nombre}',
    mediaTypeId: '00000000-0000-4000-8000-000000000001',
  })
  expect(invalidType.statusCode).toBe(422)
  expect(invalidType.json()).toMatchObject({
    error: { code: 'invalid_media_type' },
  })

  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'MED-AUTO',
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, personId)
  const draft = await preview(assignmentId, linkedTemplateId, {
    extra: 'manual',
    nombre: 'Falso',
  })
  assertStatus(draft, 200, 'preview responsiva')
  expect(draft.headers['content-type']).toContain('application/pdf')
  expect(draft.rawPayload.subarray(0, 5).toString('ascii')).toBe('%PDF-')
  expect(await mediaStatus(mediaId)).toBe('assigned')
  expect((await signedDocuments(assignmentId)).total).toBe(0)
})

it('autollena la responsiva firmada y guarda el PDF', async () => {
  const assignmentId = await newAssignment('MED-GEN')
  const generated = await ctx.app.inject({
    method: 'POST',
    url: `/api/assignments/${assignmentId}/responsivas/generated`,
    headers: cookieHeaders(adminCookie),
    payload: {
      templateId: linkedTemplateId,
      content: { extra: 'manual', nombre: 'Falso' },
      signaturePngBase64: TINY_PNG_BASE64,
    },
  })
  assertStatus(generated, 201, 'generated responsiva')
  const signed = generated.json<{ id: string; fileName: string }>()
  const documentId = signed.id
  const expectedFileName =
    'Responsiva Tarjeta RFID - Pérez Ana - [Dirección General] - MED-GEN.pdf'
  expect(signed.fileName).toBe(expectedFileName)
  const listed = await signedDocuments(assignmentId)
  expect(listed.total).toBe(1)
  expect(listed.items[0]?.fileName).toBe(expectedFileName)
  expect(listed.items[0]?.content).toMatchObject({
    nombre: 'Ana Pérez',
    numEmpleado: 'EMP-77',
    dependencia: 'Dirección General',
    folio: 'MED-GEN',
    tipo: 'Tarjeta RFID',
    organizacion: 'Institución Prueba',
    ciudad: 'Monterrey',
    monto: '$300.00',
    extra: 'manual',
  })
  expect(listed.items[0]?.content.fecha).toBeTruthy()
  const file = await ctx.app.inject({
    method: 'GET',
    url: `/api/signed-documents/${documentId}/file`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(file, 200, 'download generated responsiva')
  expect(file.rawPayload.subarray(0, 5).toString('ascii')).toBe('%PDF-')
  expect(String(file.headers['content-disposition'])).toContain(
    `filename*=UTF-8''${encodeURIComponent(expectedFileName)}`,
  )
})

it('rechaza vista previa inactiva, sin capacidad o fuera de alcance', async () => {
  const inactiveTemplate = await createTemplate({
    name: 'Borrador inactivo',
    content: 'Para {nombre}',
  })
  const inactiveId = inactiveTemplate.json<{ id: string }>().id
  const assignmentId = await newAssignment('MED-SCOPE-PREVIEW')
  await ctx.app.inject({
    method: 'PATCH',
    url: `/api/document-templates/${inactiveId}`,
    headers: cookieHeaders(adminCookie),
    payload: { isActive: false },
  })
  const inactive = await preview(assignmentId, inactiveId)
  expect(inactive.statusCode).toBe(422)
  expect(inactive.json()).toMatchObject({
    error: { code: 'invalid_template' },
  })

  const activeTemplate = await createTemplate({
    name: 'Borrador activo',
    content: 'Para {nombre}',
  })
  const activeId = activeTemplate.json<{ id: string }>().id
  const withoutCapability = await createScopedUser(ctx, adminCookie, {
    email: 'preview-no-cap@example.com',
    password: 'contraseña-preview-1',
    roleName: 'Sin responsivas manage',
    capabilities: ['responsives.view'],
  })
  const forbidden = await preview(
    assignmentId,
    activeId,
    {},
    withoutCapability.cookie,
  )
  expect(forbidden.statusCode).toBe(403)

  const otherBuilding = await ctx.app.inject({
    method: 'POST',
    url: '/api/buildings',
    headers: cookieHeaders(adminCookie),
    payload: { name: 'Edificio fuera de alcance' },
  })
  const outside = await createScopedUser(ctx, adminCookie, {
    email: 'preview-outside@example.com',
    password: 'contraseña-preview-2',
    roleName: 'Responsivas fuera',
    capabilities: ['responsives.manage', 'responsives.view'],
    scopeEntries: [
      {
        kind: 'location',
        id: otherBuilding.json<{ id: string }>().id,
      },
    ],
  })
  expect(
    (await preview(assignmentId, activeId, {}, outside.cookie)).statusCode,
  ).toBe(404)
  expect((await preview(assignmentId, activeId)).statusCode).toBe(200)
})
