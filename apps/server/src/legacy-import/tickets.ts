import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import type { Executor } from '../db/client.js'
import {
  loadIdMap,
  loadRows,
  putIdMap,
  type ProgressReporter,
} from './store.js'
import { deterministicUuid } from './transforms.js'

function isoDate(value: unknown, fallback = new Date()): string {
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
  }
  if (value instanceof Date) return value.toISOString()
  return fallback.toISOString()
}

function ticketRequester(
  ticket: Record<string, unknown>,
  history: Record<string, unknown>[],
): string | null {
  if (ticket.created_by != null) return String(ticket.created_by)
  const match = history.find(
    (row) =>
      row.entity_type === 'TICKET' &&
      String(row.entity_id) === String(ticket.id) &&
      row.action === 'CREATE' &&
      row.performed_by != null,
  )
  return match ? String(match.performed_by) : null
}

type TicketTarget = {
  type: 'termination' | 'failure_report'
  targetPersonId: string | null
  targetMediaId: string | null
}

function resolveTarget(
  ticket: Record<string, unknown>,
  media: Record<string, unknown>[],
  zkbioTypeId: string | undefined,
): TicketTarget | null {
  const oldType = String(ticket.type ?? '')
  if (oldType === 'Baja de Persona') {
    return {
      type: 'termination',
      targetPersonId: ticket.person_id ? String(ticket.person_id) : null,
      targetMediaId: null,
    }
  }
  if (oldType !== 'Reporte de Falla') return null
  const personId = String(ticket.person_id ?? '')
  const current = media.find(
    (row) =>
      String(row.person_id ?? '') === personId &&
      String(row.media_type_id ?? '') === String(zkbioTypeId ?? '') &&
      row.status === 'active',
  )
  return {
    type: 'failure_report',
    targetPersonId: null,
    targetMediaId: current ? String(current.id) : null,
  }
}

type TicketContext = {
  tx: Executor
  actor: Actor
  history: Record<string, unknown>[]
  profileMap: Map<string, string>
  media: Record<string, unknown>[]
  zkbioTypeId?: string
}

async function insertTicket(
  context: TicketContext,
  ticket: Record<string, unknown>,
  target: TicketTarget,
): Promise<Record<string, unknown>> {
  const oldRequester = ticketRequester(ticket, context.history)
  const requesterId =
    (oldRequester && context.profileMap.get(oldRequester)) || context.actor.id
  const id = deterministicUuid('tickets', String(ticket.id))
  const createdAt = isoDate(ticket.created_at)
  const updatedAt = isoDate(ticket.updated_at)
  await context.tx.execute(sql`
    insert into public.tickets (
      id, type, status, requester_id, target_person_id, target_media_id,
      description, request_data, created_at, updated_at
    ) values (
      ${id}, ${target.type}, 'open', ${requesterId},
      ${target.targetPersonId}, ${target.targetMediaId},
      ${ticket.description == null ? null : String(ticket.description)},
      '{}'::jsonb, ${createdAt}::timestamptz, ${updatedAt}::timestamptz
    )
    on conflict (id) do update set
      type = excluded.type,
      requester_id = excluded.requester_id,
      target_person_id = excluded.target_person_id,
      target_media_id = excluded.target_media_id,
      description = excluded.description,
      updated_at = excluded.updated_at
  `)
  await putIdMap(context.tx, {
    sourceTable: 'tickets',
    sourceId: String(ticket.id),
    targetTable: 'tickets',
    targetId: id,
  })
  return { oldId: ticket.id, newId: id, type: target.type }
}

export async function importTickets(
  tx: Executor,
  actor: Actor,
  onProgress?: ProgressReporter,
): Promise<{ processed: number; details: Record<string, unknown> }> {
  const tickets = await loadRows(tx, 'tickets')
  const mediaTypes = await loadRows(tx, 'access_media_types')
  const zkbioTypeId = mediaTypes.find(
    (row) => String(row.name).toUpperCase() === 'ZKBIO',
  )?.id
  const context: TicketContext = {
    tx,
    actor,
    history: await loadRows(tx, 'history_logs'),
    profileMap: await loadIdMap(tx, 'profiles', 'users'),
    media: await loadRows(tx, 'access_media'),
    zkbioTypeId: zkbioTypeId == null ? undefined : String(zkbioTypeId),
  }
  const imported: Array<Record<string, unknown>> = []
  let skippedFirma = 0
  for (const ticket of tickets) {
    if (String(ticket.type ?? '') === 'Firma Responsiva') {
      skippedFirma += 1
      continue
    }
    const target = resolveTarget(ticket, context.media, context.zkbioTypeId)
    if (!target || (!target.targetPersonId && !target.targetMediaId)) continue
    imported.push(await insertTicket(context, ticket, target))
    await onProgress?.(imported.length)
  }
  return {
    processed: imported.length,
    details: { imported, skippedFirmaResponsiva: skippedFirma },
  }
}
