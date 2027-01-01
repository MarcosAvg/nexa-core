import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createScopedUser,
  setupAdmin,
} from './api-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let adminCookie: string

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
})

afterAll(async () => {
  await ctx.close()
})

async function getMailTemplates(
  cookie = adminCookie,
): Promise<MailTemplatesBody> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: '/api/mail-templates',
    headers: cookieHeaders(cookie),
  })
  assertStatus(response, 200, 'mail templates')
  return response.json<MailTemplatesBody>()
}

async function updateSettings(payload: Record<string, unknown>) {
  return ctx.app.inject({
    method: 'PUT',
    url: '/api/instance-settings',
    headers: cookieHeaders(adminCookie),
    payload,
  })
}

type MailTemplatesBody = {
  organizationName: string
  timezone: string
  qr: { subject: string; body: string }
  responsiva: { subject: string; body: string }
}

it('devuelve valores por defecto y permite actualizar plantillas con auditoría', async () => {
  const initial = await getMailTemplates()
  expect(initial.qr.subject).toBe('Pase temporal de {nombre}')
  expect(initial.responsiva.subject).toBe('Responsiva de {nombre}')
  expect(initial.qr.body).toContain('{enlace}')
  expect(initial.responsiva.body).toContain('{folio}')
  expect(initial.organizationName).toBe('')
  expect(initial.timezone).toBe('UTC')

  const payload = {
    organizationName: 'Institución de Prueba',
    city: 'Monterrey',
    replacementCost: '$100',
    timezone: 'America/Monterrey',
    qrEmailSubject: 'Pase personalizado {nombre}',
    qrEmailBody: 'Hola {nombre}, motivo {motivo}.\nEnlace: {enlace}',
    responsivaEmailSubject: 'Responsiva personalizada {nombre}',
    responsivaEmailBody: 'Hola {nombre}, folio {folio}.',
  }
  const updated = await updateSettings(payload)
  assertStatus(updated, 200, 'update mail templates')
  expect(updated.json<Record<string, string>>()).toMatchObject({
    qrEmailSubject: payload.qrEmailSubject,
    qrEmailBody: payload.qrEmailBody,
    responsivaEmailSubject: payload.responsivaEmailSubject,
    responsivaEmailBody: payload.responsivaEmailBody,
  })

  expect(await getMailTemplates()).toMatchObject({
    organizationName: payload.organizationName,
    timezone: payload.timezone,
    qr: { subject: payload.qrEmailSubject, body: payload.qrEmailBody },
    responsiva: {
      subject: payload.responsivaEmailSubject,
      body: payload.responsivaEmailBody,
    },
  })

  const audit = await ctx.app.inject({
    method: 'GET',
    url: '/api/audit-events?entityType=instance_settings',
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(audit, 200, 'settings audit')
  const events = audit.json<{
    items: Array<{ action: string; data: Record<string, unknown> }>
  }>().items
  expect(
    events.some(
      (event) =>
        event.action === 'updated' &&
        event.data.qrEmailSubject === payload.qrEmailSubject &&
        event.data.responsivaEmailBody === payload.responsivaEmailBody,
    ),
  ).toBe(true)
})

it('protege la edición y permite leer plantillas a cualquier sesión', async () => {
  const viewer = await createScopedUser(ctx, adminCookie, {
    email: 'viewer.mail@example.com',
    password: 'contraseña-correo-1',
    roleName: 'Visor de correo',
    capabilities: ['personnel.view'],
  })

  const forbidden = await ctx.app.inject({
    method: 'PUT',
    url: '/api/instance-settings',
    headers: cookieHeaders(viewer.cookie),
    payload: { qrEmailSubject: 'No permitido' },
  })
  assertStatus(forbidden, 403, 'viewer cannot edit templates')

  expect((await getMailTemplates(viewer.cookie)).qr.subject).toContain('Pase')

  const anonymous = await ctx.app.inject({
    method: 'GET',
    url: '/api/mail-templates',
  })
  assertStatus(anonymous, 401, 'anonymous mail templates')

  assertStatus(
    await updateSettings({ qrEmailSubject: '   ' }),
    400,
    'blank subject',
  )
  assertStatus(
    await updateSettings({ responsivaEmailBody: '' }),
    400,
    'blank body',
  )
})
