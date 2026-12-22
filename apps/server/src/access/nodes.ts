import { sql } from 'drizzle-orm'

import type { Scope } from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'

export async function validateAccessNodes(
  db: Executor,
  scope: Scope,
  nodeIds: string[],
): Promise<string[]> {
  const unique = [...new Set(nodeIds)].sort()
  if (unique.length === 0) return []
  const result = await db.execute(sql`
    select id, has_access_control
    from public.location_nodes
    where id in (
      select jsonb_array_elements_text(${JSON.stringify(unique)}::jsonb)::uuid
    )
  `)
  const rows = result.rows as { id: string; has_access_control: boolean }[]
  if (rows.length !== unique.length) {
    throw new AppError(422, 'invalid_access_node', 'El nodo indicado no existe')
  }
  if (rows.some((row) => !row.has_access_control)) {
    throw new AppError(
      422,
      'invalid_access_node',
      'Solo los nodos con control de acceso reciben accesos',
    )
  }
  if (
    !scope.hasGlobalScope &&
    unique.some((id) => !scope.locationNodeIds.has(id))
  ) {
    throw new AppError(404, 'not_found', 'Nodo fuera de alcance')
  }
  return unique
}

export async function loadAuthorizedAccessByPerson(
  db: Executor,
  personIds: string[],
): Promise<Map<string, string[]>> {
  if (personIds.length === 0) return new Map()
  const result = await db.execute(sql`
    select person_id,
      array_agg(location_node_id order by location_node_id) as nodes
    from public.person_access_nodes
    where person_id in (
      select jsonb_array_elements_text(${JSON.stringify(personIds)}::jsonb)::uuid
    )
    group by person_id
  `)
  return new Map(
    (result.rows as { person_id: string; nodes: string[] }[]).map((row) => [
      row.person_id,
      row.nodes,
    ]),
  )
}

export async function loadEffectiveAccessByPerson(
  db: Executor,
  personIds: string[],
): Promise<Map<string, string[]>> {
  if (personIds.length === 0) return new Map()
  const result = await db.execute(sql`
    select pa.person_id,
      array_agg(distinct pa.location_node_id order by pa.location_node_id) as nodes
    from public.person_access_nodes pa
    join public.media_assignments ma
      on ma.person_id = pa.person_id and ma.ended_at is null
    join public.access_media m
      on m.id = ma.media_id and m.status = 'delivered'
    join public.media_type_access_nodes mta
      on mta.media_type_id = m.media_type_id
      and mta.location_node_id = pa.location_node_id
    where pa.person_id in (
      select jsonb_array_elements_text(${JSON.stringify(personIds)}::jsonb)::uuid
    )
    group by pa.person_id
  `)
  return new Map(
    (result.rows as { person_id: string; nodes: string[] }[]).map((row) => [
      row.person_id,
      row.nodes,
    ]),
  )
}
