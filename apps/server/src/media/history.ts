import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope, mediaInScope } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp, toIsoTimestampOrNull } from '../http/time.js'
import type { AssignmentOrigin } from './assignments.js'
import { loadMediaRow, mediaAssigneeScope } from './inventory.js'

export type AssignmentHistoryItem = {
  id: string
  mediaId: string
  personId: string
  personName: string
  origin: AssignmentOrigin
  assignedAt: string
  programmedAt: string | null
  deliveredAt: string | null
  endedAt: string | null
  endReason: string | null
}

type HistoryRow = {
  id: string
  media_id: string
  person_id: string
  first_name: string
  last_name: string
  origin: AssignmentOrigin
  assigned_at: Date
  programmed_at: Date | null
  delivered_at: Date | null
  ended_at: Date | null
  end_reason: string | null
}

export async function listMediaAssignments(
  db: Database,
  actor: Actor,
  mediaId: string,
): Promise<AssignmentHistoryItem[]> {
  const scope = await loadScope(db, actor)
  const media = await loadMediaRow(db, mediaId)
  if (
    !mediaInScope(scope, media.type_buildings ?? [], mediaAssigneeScope(media))
  ) {
    throw new AppError(404, 'not_found', 'Medio no encontrado')
  }
  const result = await db.execute(sql`
    select ma.id, ma.media_id, ma.person_id, p.first_name, p.last_name,
      ma.origin, ma.assigned_at, ma.programmed_at, ma.delivered_at,
      ma.ended_at, ma.end_reason
    from public.media_assignments ma
    join public.personnel p on p.id = ma.person_id
    where ma.media_id = ${mediaId}
    order by ma.assigned_at desc, ma.id desc
  `)
  return (result.rows as HistoryRow[]).map((row) => ({
    id: row.id,
    mediaId: row.media_id,
    personId: row.person_id,
    personName: `${row.first_name} ${row.last_name}`,
    origin: row.origin,
    assignedAt: toIsoTimestamp(row.assigned_at),
    programmedAt: toIsoTimestampOrNull(row.programmed_at),
    deliveredAt: toIsoTimestampOrNull(row.delivered_at),
    endedAt: toIsoTimestampOrNull(row.ended_at),
    endReason: row.end_reason,
  }))
}
