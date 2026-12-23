import { Client } from 'pg'
import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  insertAssignment,
  insertMedia,
  insertTicket,
} from './domain-fixtures.js'
import type { BaseFixture } from './domain-seed.js'
import { seedDomainBase } from './domain-seed.js'
import { resetTestDatabase } from './helpers.js'

const VALID_SHA = 'a'.repeat(64)

let owner: Client
let base: BaseFixture

beforeAll(async () => {
  await resetTestDatabase()
  const url = process.env.MIGRATION_DATABASE_URL
  if (!url) throw new Error('MIGRATION_DATABASE_URL is required')
  owner = new Client({ connectionString: url })
  await owner.connect()
  base = await seedDomainBase(owner)
})

afterAll(async () => {
  await owner.end()
})

it('permite una sola asignación activa por medio y valida sus cierres', async () => {
  const mediaId = await insertMedia(owner, base.mediaTypeId, 'ASSIGN-1')
  const assignmentId = await insertAssignment(owner, mediaId, base.personId)

  await expect(insertAssignment(owner, mediaId, base.personId)).rejects.toThrow(
    /duplicate key/,
  )

  await expect(
    owner.query(
      'update public.media_assignments set ended_at = now() where id = $1',
      [assignmentId],
    ),
  ).rejects.toThrow(/end_consistency/)

  await owner.query(
    `update public.media_assignments
     set ended_at = now(), end_reason = 'returned'
     where id = $1`,
    [assignmentId],
  )
  await insertAssignment(owner, mediaId, base.personId)
})

it('exige destino individual y motivos en los tiquets', async () => {
  const requesterId = base.userId

  await expect(
    insertTicket(owner, { requesterId, type: 'creation' }),
  ).resolves.toBeTruthy()
  await expect(
    insertTicket(owner, {
      requesterId,
      type: 'creation',
      targetPersonId: base.personId,
    }),
  ).rejects.toThrow(/tickets_target_check/)
  await expect(
    insertTicket(owner, { requesterId, type: 'modification' }),
  ).rejects.toThrow(/tickets_target_check/)
  await expect(
    insertTicket(owner, {
      requesterId,
      targetPersonId: base.personId,
      targetMediaId: base.mediaId,
    }),
  ).rejects.toThrow(/tickets_target_check/)
  await expect(
    insertTicket(owner, {
      requesterId,
      status: 'paused',
      targetPersonId: base.personId,
    }),
  ).rejects.toThrow(/paused_reason/)
  await expect(
    insertTicket(owner, {
      requesterId,
      status: 'resolved',
      targetPersonId: base.personId,
    }),
  ).rejects.toThrow(/resolved_outcome/)
  await expect(
    insertTicket(owner, {
      requesterId,
      status: 'rejected',
      targetPersonId: base.personId,
    }),
  ).rejects.toThrow(/rejected_reason/)
  await expect(
    insertTicket(owner, {
      requesterId,
      status: 'resolved',
      type: 'block',
      targetPersonId: base.personId,
      resolutionOutcome: 'repaired',
    }),
  ).rejects.toThrow(/resolution_outcome/)

  await insertTicket(owner, {
    requesterId,
    type: 'modification',
    targetPersonId: base.personId,
  })
})

it('valida las restricciones de los documentos firmados', async () => {
  const mediaId = await insertMedia(owner, base.mediaTypeId, 'DOC-1')
  const assignmentId = await insertAssignment(owner, mediaId, base.personId)
  const otherMediaId = await insertMedia(owner, base.mediaTypeId, 'DOC-2')
  const insertDoc =
    'insert into public.signed_documents (person_id, access_media_id, assignment_id, kind, template_id, template_version, legal_snapshot, file_path, file_sha256, signed_at, recorded_by) values ($1, $2, $3, $4, null, null, null, $5, $6, now(), $7)'

  await expect(
    owner.query(insertDoc, [
      base.personId,
      mediaId,
      assignmentId,
      'generated',
      'docs/resp.pdf',
      VALID_SHA,
      base.userId,
    ]),
  ).rejects.toThrow(/generated_fields/)
  await expect(
    owner.query(insertDoc, [
      base.personId,
      mediaId,
      assignmentId,
      'uploaded',
      '/abs/resp.pdf',
      VALID_SHA,
      base.userId,
    ]),
  ).rejects.toThrow(/file_path/)
  await expect(
    owner.query(insertDoc, [
      base.personId,
      mediaId,
      assignmentId,
      'uploaded',
      'docs/resp.pdf',
      'invalido',
      base.userId,
    ]),
  ).rejects.toThrow(/file_sha256/)
  await expect(
    owner.query(insertDoc, [
      base.personId,
      otherMediaId,
      assignmentId,
      'uploaded',
      'docs/resp.pdf',
      VALID_SHA,
      base.userId,
    ]),
  ).rejects.toThrow(/foreign key|violates/)
})

it('no entrega un medio sin responsiva y permite entregarlo con una', async () => {
  const mediaId = await insertMedia(owner, base.mediaTypeId, 'DOC-DELIVER')
  const assignmentId = await insertAssignment(owner, mediaId, base.personId)

  await expect(
    owner.query(
      "update public.access_media set status = 'delivered' where id = $1",
      [mediaId],
    ),
  ).rejects.toThrow(/requires a signed document/)

  await owner.query(
    `insert into public.signed_documents (
       person_id, access_media_id, assignment_id, kind, file_path,
       file_sha256, signed_at, recorded_by
     ) values ($1, $2, $3, 'uploaded', 'responsivas/resp.pdf', $4, now(), $5)`,
    [base.personId, mediaId, assignmentId, VALID_SHA, base.userId],
  )
  await owner.query(
    "update public.access_media set status = 'delivered' where id = $1",
    [mediaId],
  )
})
