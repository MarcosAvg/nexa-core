import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'
import {
  historicalBajaMediaIds,
  validOldDocuments,
  type LegacyRow,
} from './analysis.js'
import { loadRows, putIdMap, type ProgressReporter } from './store.js'

function isoDate(value: unknown, fallback = new Date()): string {
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
  }
  if (value instanceof Date) return value.toISOString()
  return fallback.toISOString()
}

function initialStatus(
  oldStatus: string,
  isHistoricalBaja: boolean,
  hasActiveAssignment: boolean,
): string {
  if (oldStatus === 'available') return 'available'
  if (oldStatus === 'inactive') return 'retired'
  if (oldStatus === 'blocked') {
    if (isHistoricalBaja) return 'retired'
    return hasActiveAssignment ? 'blocked' : 'retired'
  }
  return 'assigned'
}

async function importMediaRows(
  tx: Executor,
  activeMediaIds: Set<string>,
  baja: Set<string>,
  onProgress?: ProgressReporter,
): Promise<{ media: number; retiredFromBlocked: number }> {
  const rows = await loadRows(tx, 'access_media')
  let retiredFromBlocked = 0
  for (const [index, row] of rows.entries()) {
    const id = String(row.id)
    const oldStatus = String(row.status ?? 'available')
    const isBaja = baja.has(id)
    if (oldStatus === 'blocked' && isBaja) retiredFromBlocked += 1
    const status = initialStatus(oldStatus, isBaja, activeMediaIds.has(id))
    await tx.execute(sql`
      insert into public.access_media (
        id, media_type_id, identifier, status, created_at, updated_at
      ) values (
        ${id}, ${String(row.media_type_id)},
        ${row.identifier == null ? null : String(row.identifier)},
        ${status}, ${isoDate(row.created_at)}::timestamptz,
        ${isoDate(row.updated_at)}::timestamptz
      )
      on conflict (id) do update set
        media_type_id = excluded.media_type_id,
        identifier = excluded.identifier,
        status = case
          when excluded.status = 'assigned' and public.access_media.status = 'delivered'
            then public.access_media.status
          else excluded.status
        end,
        updated_at = excluded.updated_at
    `)
    await putIdMap(tx, {
      sourceTable: 'access_media',
      sourceId: id,
      targetTable: 'access_media',
      targetId: id,
    })
    await onProgress?.(index + 1)
  }
  return { media: rows.length, retiredFromBlocked }
}

type AssignmentPlan = {
  assignment: LegacyRow
  active: boolean
  endReason: 'returned' | 'retired' | null
}

function buildAssignmentPlans(
  assignments: LegacyRow[],
  mediaById: Map<string, LegacyRow>,
  historicBaja: Set<string>,
): AssignmentPlan[] {
  const plans: AssignmentPlan[] = []
  for (const assignment of assignments) {
    if (assignment.status === 'active') {
      if (assignment.access_media_id == null) continue
      plans.push({ assignment, active: true, endReason: null })
      continue
    }
    if (assignment.access_media_id == null) continue
    const media = mediaById.get(String(assignment.access_media_id))
    if (!media) continue
    const mediaStatus = String(media.status ?? '')
    const endReason =
      mediaStatus === 'available' &&
      !historicBaja.has(String(assignment.access_media_id))
        ? 'returned'
        : 'retired'
    plans.push({ assignment, active: false, endReason })
  }
  return plans
}

async function importAssignments(
  tx: Executor,
  mediaById: Map<string, LegacyRow>,
  historicBaja: Set<string>,
): Promise<{ active: number; revoked: number }> {
  const assignments = await loadRows(tx, 'access_assignments')
  const plans = buildAssignmentPlans(assignments, mediaById, historicBaja)
  let active = 0
  let revoked = 0
  const validDocKeys = new Set(
    validOldDocuments(await loadRows(tx, 'signed_documents'), assignments).map(
      (doc) => `${String(doc.access_media_id)}:${String(doc.person_id)}`,
    ),
  )
  for (const plan of plans) {
    const row = plan.assignment
    const assignmentId = String(row.id)
    const mediaId = String(row.access_media_id)
    const personId = String(row.person_id)
    const media = mediaById.get(mediaId)
    const assignedAt = isoDate(row.assigned_at)
    const programmedAt =
      media && media.programming_status === 'done' && plan.active
        ? assignedAt
        : null
    const revokedAt = plan.active ? null : isoDate(row.revoked_at)
    const hasDoc = validDocKeys.has(`${mediaId}:${personId}`)
    const deliveredAt = plan.active ? null : hasDoc ? assignedAt : null
    await tx.execute(sql`
      insert into public.media_assignments (
        id, media_id, person_id, origin, assigned_at, programmed_at,
        delivered_at, ended_at, end_reason, created_at
      ) values (
        ${assignmentId}, ${mediaId}, ${personId}, 'assignment',
        ${assignedAt}::timestamptz, ${programmedAt}::timestamptz,
        ${deliveredAt}::timestamptz, ${revokedAt}::timestamptz,
        ${plan.endReason}, ${assignedAt}::timestamptz
      )
      on conflict (id) do update set
        media_id = excluded.media_id,
        person_id = excluded.person_id,
        assigned_at = excluded.assigned_at,
        programmed_at = coalesce(public.media_assignments.programmed_at, excluded.programmed_at),
        delivered_at = coalesce(public.media_assignments.delivered_at, excluded.delivered_at),
        ended_at = excluded.ended_at,
        end_reason = excluded.end_reason
    `)
    if (plan.active) active += 1
    else revoked += 1
  }
  return { active, revoked }
}

export async function importMedia(
  tx: Executor,
  onProgress?: ProgressReporter,
): Promise<{
  processed: number
  details: Record<string, unknown>
}> {
  const history = await loadRows(tx, 'history_logs')
  const historicBaja = historicalBajaMediaIds(history)
  const assignments = await loadRows(tx, 'access_assignments')
  const activeMediaIds = new Set(
    assignments
      .filter((row) => row.status === 'active' && row.access_media_id != null)
      .map((row) => String(row.access_media_id)),
  )
  const mediaRows = await loadRows(tx, 'access_media')
  const mediaById = new Map(mediaRows.map((row) => [String(row.id), row]))
  const media = await importMediaRows(
    tx,
    activeMediaIds,
    historicBaja,
    onProgress,
  )
  const assignmentCounts = await importAssignments(tx, mediaById, historicBaja)
  return {
    processed: media.media,
    details: {
      ...media,
      ...assignmentCounts,
      skippedRevokedWithoutMedia: assignments.filter(
        (row) => row.status !== 'active' && row.access_media_id == null,
      ).length,
    },
  }
}
