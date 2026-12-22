import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope, personnelInScope } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp, toIsoTimestampOrNull } from '../http/time.js'
import { loadPersonnelRow, personScopeTarget } from '../personnel/repository.js'

export type PersonMediaDto = {
  id: string
  assignmentId: string
  mediaTypeId: string
  mediaTypeName: string
  identifier: string | null
  status: string
  assignedAt: string
  deliveredAt: string | null
  accessNodeIds: string[]
}

type Row = {
  id: string
  assignment_id: string
  media_type_id: string
  media_type_name: string
  identifier: string | null
  status: string
  assigned_at: Date
  delivered_at: Date | null
  access_nodes: string[] | null
}

export async function listPersonMedia(
  db: Database,
  actor: Actor,
  personId: string,
): Promise<PersonMediaDto[]> {
  const scope = await loadScope(db, actor)
  const person = await loadPersonnelRow(db, personId)
  if (!personnelInScope(scope, personScopeTarget(person))) {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  const result = await db.execute(sql`
    select m.id, ma.id as assignment_id,
      m.media_type_id, t.name as media_type_name, m.identifier,
      m.status, ma.assigned_at, ma.delivered_at,
      coalesce((
        select array_agg(pa.location_node_id order by pa.location_node_id)
        from public.person_access_nodes pa
        join public.media_type_access_nodes mta
          on mta.media_type_id = m.media_type_id
          and mta.location_node_id = pa.location_node_id
        where pa.person_id = ma.person_id
      ), '{}') as access_nodes
    from public.media_assignments ma
    join public.access_media m on m.id = ma.media_id
    join public.media_types t on t.id = m.media_type_id
    where ma.person_id = ${personId} and ma.ended_at is null
    order by ma.assigned_at desc, m.id
  `)
  return (result.rows as Row[]).map((row) => ({
    id: row.id,
    assignmentId: row.assignment_id,
    mediaTypeId: row.media_type_id,
    mediaTypeName: row.media_type_name,
    identifier: row.identifier,
    status: row.status,
    assignedAt: toIsoTimestamp(row.assigned_at),
    deliveredAt: toIsoTimestampOrNull(row.delivered_at),
    accessNodeIds: row.access_nodes ?? [],
  }))
}
