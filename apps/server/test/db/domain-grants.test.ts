import { Client } from 'pg'
import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  insertAssignment,
  insertLocationNode,
  insertLocationType,
  insertMedia,
  insertMediaType,
  insertOrgType,
  insertOrgUnit,
  insertPersonnel,
  insertTicket,
  insertUser,
} from './domain-fixtures.js'
import { resetTestDatabase } from './helpers.js'

const VALID_SHA = 'a'.repeat(64)

type GrantsFixture = {
  userId: string
  personId: string
  mediaId: string
  signedDocumentId: string
  ticketId: string
}

async function seedGrantsBase(owner: Client): Promise<GrantsFixture> {
  const buildingType = await insertLocationType(owner, 'building', 'Edificio')
  const floorType = await insertLocationType(owner, 'floor', 'Piso')
  const building = await insertLocationNode(owner, {
    typeId: buildingType,
    name: 'Edificio Central',
    hasAccessControl: true,
  })
  const floor = await insertLocationNode(owner, {
    typeId: floorType,
    name: 'Piso 1',
    parentId: building,
  })
  const orgType = await insertOrgType(owner, 'Dependencia')
  const orgUnit = await insertOrgUnit(owner, orgType, 'Dirección')
  const userId = await insertUser(owner, 'grants@example.com')
  const personId = await insertPersonnel(owner, {
    firstName: 'Luis',
    lastName: 'Gómez',
    orgUnitId: orgUnit,
    buildingId: building,
    floorId: floor,
    userId,
  })
  const mediaType = await insertMediaType(owner, 'Tarjeta')
  const mediaId = await insertMedia(owner, mediaType, 'GRANT-1')
  const assignmentId = await insertAssignment(owner, mediaId, personId)
  const document = await owner.query<{ id: string }>(
    `insert into public.signed_documents (
       person_id, access_media_id, assignment_id, kind, file_path,
       file_sha256, signed_at, recorded_by
     ) values ($1, $2, $3, 'uploaded', 'responsivas/doc.pdf', $4, now(), $5)
     returning id`,
    [personId, mediaId, assignmentId, VALID_SHA, userId],
  )
  const ticketId = await insertTicket(owner, {
    requesterId: userId,
    targetPersonId: personId,
  })
  await owner.query(
    `insert into public.notifications (user_id, event_type, resource_type, resource_id)
     values ($1, 'ticket.created', 'ticket', $2)`,
    [userId, ticketId],
  )
  await owner.query(
    `insert into public.audit_events (actor_id, entity_type, entity_id, action)
     values ($1, 'ticket', $2, 'created')`,
    [userId, ticketId],
  )
  const signedDocumentId = document.rows[0]?.id
  if (!signedDocumentId) throw new Error('Expected signed document')
  return { userId, personId, mediaId, signedDocumentId, ticketId }
}

let owner: Client
let app: Client
let fixture: GrantsFixture

beforeAll(async () => {
  await resetTestDatabase()
  owner = new Client({
    connectionString: process.env.MIGRATION_DATABASE_URL,
  })
  app = new Client({ connectionString: process.env.DATABASE_URL })
  await owner.connect()
  await app.connect()
  fixture = await seedGrantsBase(owner)
})

afterAll(async () => {
  await app.end()
  await owner.end()
})

it('permite al rol de aplicación operar tablas mutables y agregar eventos', async () => {
  const capabilities = await app.query<{ count: number }>(
    'select count(*)::int as count from public.capabilities',
  )
  expect(capabilities.rows[0]?.count).toBeGreaterThan(0)

  const role = await app.query<{ id: string }>(
    "insert into public.roles (name) values ('Rol app') returning id",
  )
  const roleId = role.rows[0]?.id
  if (!roleId) throw new Error('Expected role')
  await app.query(
    `insert into public.role_capabilities (role_id, capability_code)
     values ($1, 'media.view')`,
    [roleId],
  )
  await app.query('update public.roles set description = $1 where id = $2', [
    'Rol de prueba',
    roleId,
  ])
  await app.query('delete from public.role_capabilities where role_id = $1', [
    roleId,
  ])
  await app.query('delete from public.roles where id = $1', [roleId])

  await app.query(
    `update public.tickets
     set status = 'paused', pause_reason = 'Esperando información'
     where id = $1`,
    [fixture.ticketId],
  )
  await app.query(
    `insert into public.audit_events (actor_id, entity_type, entity_id, action)
     values ($1, 'ticket', $2, 'checked')`,
    [fixture.userId, fixture.ticketId],
  )
})

it('niega escritura en capacidades y edición o borrado de tablas de solo agregar', async () => {
  await expect(
    app.query(
      "insert into public.capabilities (code, description) values ('inventada', 'No')",
    ),
  ).rejects.toThrow(/permission denied/)

  await expect(
    app.query(
      "update public.signed_documents set file_path = 'otro.pdf' where id = $1",
      [fixture.signedDocumentId],
    ),
  ).rejects.toThrow(/permission denied/)
  await expect(
    app.query('delete from public.signed_documents where id = $1', [
      fixture.signedDocumentId,
    ]),
  ).rejects.toThrow(/permission denied/)

  await expect(
    app.query("update public.audit_events set action = 'tampered'"),
  ).rejects.toThrow(/permission denied/)
  await expect(app.query('delete from public.audit_events')).rejects.toThrow(
    /permission denied/,
  )

  await expect(
    app.query('delete from public.tickets where id = $1', [fixture.ticketId]),
  ).rejects.toThrow(/permission denied/)
  await expect(
    app.query('delete from public.access_media where id = $1', [
      fixture.mediaId,
    ]),
  ).rejects.toThrow(/permission denied/)
  await expect(app.query('delete from public.ticket_comments')).rejects.toThrow(
    /permission denied/,
  )
})
