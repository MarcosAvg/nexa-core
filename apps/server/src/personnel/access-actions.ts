import { sql } from 'drizzle-orm'

import {
  validatePersonAccess,
  type FloorAccessGroup,
  type SpecialAccessGroup,
} from '../access/nodes.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { recordPersonnelAction, requireScopedPerson } from './action-support.js'
import { getPersonnel, type PersonnelDto } from './service.js'

type PersonAccessInput = {
  floorAccess: FloorAccessGroup[]
  specialAccess: SpecialAccessGroup[]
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
    input.input.specialAccess,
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
  if (access.specialRows.length > 0) {
    await tx.execute(sql`
      insert into public.person_special_access (person_id, special_access_id, media_type_id)
      select ${id}, x."specialAccessId", x."mediaTypeId"
      from jsonb_to_recordset(${JSON.stringify(access.specialRows)}::jsonb)
        as x("specialAccessId" uuid, "mediaTypeId" uuid)
    `)
  }
  await recordPersonnelAction({
    tx,
    actor,
    row,
    actionType: 'access_updated',
    payload: {
      floorAccess: input.input.floorAccess,
      specialAccess: input.input.specialAccess,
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
