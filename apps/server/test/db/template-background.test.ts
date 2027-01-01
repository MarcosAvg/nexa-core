import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders, setupAdmin } from './api-helpers.js'
import {
  createBaseStructure,
  TINY_PNG_BASE64,
  type BaseStructure,
} from './api-domain-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let filesDir: string
let adminCookie: string
let base: BaseStructure

beforeAll(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'nexa-template-bg-'))
  process.env.FILES_DIR = filesDir
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  base = await createBaseStructure(ctx, adminCookie)
})

afterAll(async () => {
  await ctx.close()
  await rm(filesDir, { recursive: true, force: true })
})

it('permite configurar, servir y quitar el fondo de una plantilla', async () => {
  const upload = await ctx.app.inject({
    method: 'PUT',
    url: `/api/document-templates/${base.templateId}/background`,
    headers: cookieHeaders(adminCookie),
    payload: { imageBase64: TINY_PNG_BASE64 },
  })
  assertStatus(upload, 200, 'upload template background')
  expect(upload.json<{ hasBackground: boolean }>().hasBackground).toBe(true)

  const image = await ctx.app.inject({
    method: 'GET',
    url: `/api/document-templates/${base.templateId}/background`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(image, 200, 'get template background')
  expect(image.headers['content-type']).toContain('image/png')

  const invalid = await ctx.app.inject({
    method: 'PUT',
    url: `/api/document-templates/${base.templateId}/background`,
    headers: cookieHeaders(adminCookie),
    payload: { imageBase64: Buffer.from('no-image').toString('base64') },
  })
  expect(invalid.statusCode).toBe(422)

  const removed = await ctx.app.inject({
    method: 'DELETE',
    url: `/api/document-templates/${base.templateId}/background`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(removed, 200, 'remove template background')
  expect(removed.json<{ hasBackground: boolean }>().hasBackground).toBe(false)
})
