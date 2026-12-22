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
  mediaTypeColor: string
  identifier: string | null
  status: string
  assignedAt: string
  programmedAt: string | null
  deliveredAt: string | null
  requiresProgramming: boolean
  requiresResponsiva: boolean
  accessNodeIds: string[]
}

type Row = {
  id: string
  assignment_id: string
  media_type_id: string
  media_type_name: string
  media_type_color: string
  identifier: string | null
  status: string
  assigned_at: Date
  programmed_at: Date | null
  delivered_at: Date | null
  requires_programming: boolean
  requires_responsiva: boolean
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
      m.media_type_id, t.name as media_type_name,
      t.color as media_type_color, m.identifier,
      m.status, ma.assigned_at, ma.programmed_at, ma.delivered_at,
      t.requires_programming, t.requires_responsiva,
      coalesce((
        select array_agg(x.node_id order by x.node_id)
        from (
          select pfa.floor_id as node_id
          from public.person_floor_access pfa
          where pfa.person_id = ma.person_id
            and pfa.media_type_id = m.media_type_id
          union
          select psa.special_access_id
          from public.person_special_access psa
          join public.special_accesses sa on sa.id = psa.special_access_id
          join public.media_type_buildings mtb
            on mtb.building_id = sa.building_id
            and mtb.media_type_id = m.media_type_id
          where psa.person_id = ma.person_id
        ) x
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
    mediaTypeColor: row.media_type_color,
    identifier: row.identifier,
    status: row.status,
    assignedAt: toIsoTimestamp(row.assigned_at),
    programmedAt: toIsoTimestampOrNull(row.programmed_at),
    deliveredAt: toIsoTimestampOrNull(row.delivered_at),
    requiresProgramming: row.requires_programming,
    requiresResponsiva: row.requires_responsiva,
    accessNodeIds: row.access_nodes ?? [],
  }))
}
