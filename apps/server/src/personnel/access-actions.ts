import { sql } from 'drizzle-orm'

import { validatePersonAccess, type FloorAccessGroup } from '../access/nodes.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { recordPersonnelAction, requireScopedPerson } from './action-support.js'
import { getPersonnel, type PersonnelDto } from './service.js'

type PersonAccessInput = {
  floorAccess: FloorAccessGroup[]
  specialAccessIds: string[]
}

export async function replacePersonAccessInTransaction(input: {
  tx: Executor
  actor: Actor
  id: string
  input: PersonAccessInput
  ticketId?: string | null
}): Promise<void> {
  const { tx, actor, id, ticketId } = input
  const { scope, row } = await requireScopedPerson(tx, actor, id)
  const access = await validatePersonAccess(
    tx,
    scope,
    input.input.floorAccess,
    input.input.specialAccessIds,
  )
  await tx.execute(
    sql`delete from public.person_floor_access where person_id = ${id}`,
  )
  await tx.execute(
    sql`delete from public.person_special_access where person_id = ${id}`,
  )
  if (access.floorRows.length > 0) {
    await tx.execute(sql`
      insert into public.person_floor_access (person_id, floor_id, media_type_id)
      select ${id}, x."floorId", x."mediaTypeId"
      from jsonb_to_recordset(${JSON.stringify(access.floorRows)}::jsonb)
        as x("floorId" uuid, "mediaTypeId" uuid)
    `)
  }
  if (access.specials.length > 0) {
    await tx.execute(sql`
      insert into public.person_special_access (person_id, special_access_id)
      select ${id}, jsonb_array_elements_text(${JSON.stringify(access.specials)}::jsonb)::uuid
    `)
  }
  await recordPersonnelAction({
    tx,
    actor,
    row,
    actionType: 'access_updated',
    payload: {
      floorAccess: input.input.floorAccess,
      specialAccessIds: access.specials,
    },
    ticketId: ticketId ?? null,
  })
}

export async function replacePersonAccess(
  db: Database,
  actor: Actor,
  id: string,
  input: PersonAccessInput,
): Promise<PersonnelDto> {
  await db.transaction((tx) =>
    replacePersonAccessInTransaction({ tx, actor, id, input }),
  )
  return getPersonnel(db, actor, id)
}
