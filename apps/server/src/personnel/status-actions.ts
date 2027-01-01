import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'
import { revokePassesForPerson } from '../provisional-access/passes.js'
import { AppError } from '../http/errors.js'
import {
  recordPersonnelAction,
  requireScopedPerson,
  type ActionBase,
  type SimpleActionInput,
} from './action-support.js'
import { loadPersonnelRow, type PersonnelRow } from './repository.js'

type TerminateInput = ActionBase & {
  id: string
  mediaAction: 'return' | 'retire'
}

export async function blockPersonnelRecord({
  tx,
  actor,
  id,
  ticketId,
}: SimpleActionInput): Promise<PersonnelRow> {
  const { row } = await requireScopedPerson(tx, actor, id)
  if (row.administrative_status !== 'active') {
    throw new AppError(409, 'invalid_state', 'La persona no está activa')
  }
  await tx.execute(sql`
    update public.personnel set administrative_status = 'blocked' where id = ${id}
  `)
  await tx.execute(sql`
    update public.access_media am
    set status = 'blocked'
    from public.media_assignments ma
    where ma.media_id = am.id
      and ma.person_id = ${id}
      and ma.ended_at is null
      and am.status in ('assigned', 'delivered')
  `)
  await revokePassesForPerson(tx, actor.id, id, 'person_blocked')
  const updated = await loadPersonnelRow(tx, id)
  await recordPersonnelAction({
    tx,
    actor,
    row: updated,
    actionType: 'block',
    payload: {},
    ticketId,
  })
  return updated
}

export async function unblockPersonnelRecord({
  tx,
  actor,
  id,
  ticketId,
}: SimpleActionInput): Promise<PersonnelRow> {
  const { row } = await requireScopedPerson(tx, actor, id)
  if (row.administrative_status !== 'blocked') {
    throw new AppError(409, 'invalid_state', 'La persona no está bloqueada')
  }
  await tx.execute(sql`
    update public.personnel set administrative_status = 'active' where id = ${id}
  `)
  await tx.execute(sql`
    update public.access_media am
    set status = case when ma.delivered_at is null then 'assigned' else 'delivered' end
    from public.media_assignments ma
    where ma.media_id = am.id
      and ma.person_id = ${id}
      and ma.ended_at is null
      and am.status = 'blocked'
  `)
  const updated = await loadPersonnelRow(tx, id)
  await recordPersonnelAction({
    tx,
    actor,
    row: updated,
    actionType: 'unblock',
    payload: {},
    ticketId,
  })
  return updated
}

async function closePersonnelMedia(
  tx: Executor,
  personId: string,
  mediaAction: 'return' | 'retire',
): Promise<void> {
  const reason = mediaAction === 'return' ? 'returned' : 'retired'
  const mediaStatus = mediaAction === 'return' ? 'available' : 'retired'
  const ended = await tx.execute(sql`
    update public.media_assignments
    set ended_at = now(), end_reason = ${reason}
    where person_id = ${personId} and ended_at is null
    returning media_id
  `)
  const mediaIds = (ended.rows as { media_id: string }[]).map(
    (row) => row.media_id,
  )
  if (mediaIds.length === 0) return
  await tx.execute(sql`
    update public.access_media
    set status = ${mediaStatus}
    where id in (
      select jsonb_array_elements_text(${JSON.stringify(mediaIds)}::jsonb)::uuid
    )
  `)
}

export async function terminatePersonnelRecord({
  tx,
  actor,
  id,
  mediaAction,
  ticketId,
}: TerminateInput): Promise<PersonnelRow> {
  const { row } = await requireScopedPerson(tx, actor, id)
  if (row.administrative_status === 'terminated') {
    throw new AppError(409, 'invalid_state', 'La persona ya está dada de baja')
  }
  await tx.execute(sql`
    update public.personnel set administrative_status = 'terminated' where id = ${id}
  `)
  await closePersonnelMedia(tx, id, mediaAction)
  await revokePassesForPerson(tx, actor.id, id, 'person_terminated')
  const updated = await loadPersonnelRow(tx, id)
  await recordPersonnelAction({
    tx,
    actor,
    row: updated,
    actionType: 'termination',
    payload: { mediaAction },
    ticketId,
  })
  return updated
}

export async function reactivatePersonnelRecord({
  tx,
  actor,
  id,
  ticketId,
}: SimpleActionInput): Promise<PersonnelRow> {
  const { row } = await requireScopedPerson(tx, actor, id)
  if (row.administrative_status !== 'terminated') {
    throw new AppError(409, 'invalid_state', 'La persona no está dada de baja')
  }
  await tx.execute(sql`
    update public.personnel set administrative_status = 'active' where id = ${id}
  `)
  const updated = await loadPersonnelRow(tx, id)
  await recordPersonnelAction({
    tx,
    actor,
    row: updated,
    actionType: 'reactivation',
    payload: {},
    ticketId,
  })
  return updated
}
