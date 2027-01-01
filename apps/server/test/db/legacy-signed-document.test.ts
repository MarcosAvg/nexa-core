import { randomUUID } from 'node:crypto'

import { sql } from 'drizzle-orm'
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

it('permite entregas históricas sin archivo y bloquea su descarga', async () => {
  const personId = await createPerson(ctx, adminCookie, base)
  const mediaId = await createMedia(ctx, adminCookie, base, {
    identifier: 'LEGACY-1',
  })
  const assignmentId = await assignMedia(ctx, adminCookie, mediaId, personId)
  const documentId = randomUUID()
  await ctx.db.execute(sql`
    insert into public.signed_documents (
      id, person_id, access_media_id, assignment_id, kind,
      template_id, template_version, content, legal_snapshot,
      file_path, file_sha256, signed_at, recorded_by
    ) values (
      ${documentId}, ${personId}, ${mediaId}, ${assignmentId}, 'legacy',
      null, null, '{"legacy":true}'::jsonb, null, null, null, now(), ${
        (await ctx.db.execute(sql`select id from public.users limit 1`)).rows[0]
          ?.id as string
      }
    )
  `)
  await ctx.db.execute(
    sql`update public.access_media set status = 'delivered' where id = ${mediaId}`,
  )
  const list = await ctx.app.inject({
    method: 'GET',
    url: `/api/signed-documents?mediaId=${mediaId}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(list, 200, 'list legacy document')
  expect(list.json<{ items: Array<{ kind: string }> }>().items[0]?.kind).toBe(
    'legacy',
  )
  const file = await ctx.app.inject({
    method: 'GET',
    url: `/api/signed-documents/${documentId}/file`,
    headers: cookieHeaders(adminCookie),
  })
  expect(file.statusCode).toBe(409)
})
