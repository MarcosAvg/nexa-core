import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'

export type AccessSituation = 'without_access' | 'partial' | 'complete'

export type PersonMediaSummary = {
  mediaTypeName: string
  status: string
}

export type AccessSummary = {
  accessSituation: AccessSituation
  inProcess: boolean
  media: PersonMediaSummary[]
}

export function calculateAccessSituation(
  requiredFloorIds: string[],
  accessibleNodeIds: string[],
): AccessSituation {
  if (accessibleNodeIds.length === 0) return 'without_access'
  if (requiredFloorIds.length === 0) return 'complete'
  const accessible = new Set(accessibleNodeIds)
  return requiredFloorIds.every((id) => accessible.has(id))
    ? 'complete'
    : 'partial'
}

type SummaryRow = { person_id: string; nodes: string[] | null }

async function requiredFloorsByPerson(
  db: Executor,
  personIds: string[],
): Promise<Map<string, string[]>> {
  const result = await db.execute(sql`
    with recursive tree as (
      select p.id as person_id, b.id as node_id, b.parent_id
      from public.personnel p
      join public.location_nodes b on b.id = p.building_node_id
      where p.id in (
        select jsonb_array_elements_text(${JSON.stringify(personIds)}::jsonb)::uuid
      )
      union
      select t.person_id, n.id, n.parent_id
      from tree t
      join public.location_nodes n on n.parent_id = t.node_id
    )
    select t.person_id, array_agg(distinct t.node_id order by t.node_id) as nodes
    from tree t
    join public.location_nodes n on n.id = t.node_id
    join public.location_node_types nt on nt.id = n.node_type_id
    where nt.semantic_kind = 'floor' and n.has_access_control
    group by t.person_id
  `)
  return new Map(
    (result.rows as SummaryRow[]).map((row) => [
      row.person_id,
      row.nodes ?? [],
    ]),
  )
}

async function accessibleNodesByPerson(
  db: Executor,
  personIds: string[],
): Promise<Map<string, string[]>> {
  const result = await db.execute(sql`
    select ma.person_id, array_agg(distinct p.location_node_id order by p.location_node_id) as nodes
    from public.media_assignments ma
    join public.access_media am on am.id = ma.media_id
    join public.media_access_permissions p on p.media_id = ma.media_id
    where ma.person_id in (
        select jsonb_array_elements_text(${JSON.stringify(personIds)}::jsonb)::uuid
      )
      and ma.ended_at is null
      and am.status = 'delivered'
    group by ma.person_id
  `)
  return new Map(
    (result.rows as SummaryRow[]).map((row) => [
      row.person_id,
      row.nodes ?? [],
    ]),
  )
}

async function inProcessByPerson(
  db: Executor,
  personIds: string[],
): Promise<Map<string, boolean>> {
  const result = await db.execute(sql`
    select p.id as person_id,
      (
        exists (
          select 1 from public.tickets t
          where t.target_person_id = p.id
            and t.status in ('open', 'in_progress', 'paused')
        )
        or exists (
          select 1 from public.media_assignments ma
          where ma.person_id = p.id
            and ma.ended_at is null
            and ma.delivered_at is null
        )
      ) as in_process
    from public.personnel p
    where p.id in (
      select jsonb_array_elements_text(${JSON.stringify(personIds)}::jsonb)::uuid
    )
  `)
  return new Map(
    (result.rows as { person_id: string; in_process: boolean }[]).map((row) => [
      row.person_id,
      row.in_process,
    ]),
  )
}

type PersonMediaRow = {
  person_id: string
  media_type_name: string
  status: string
}

async function activeMediaByPerson(
  db: Executor,
  personIds: string[],
): Promise<Map<string, PersonMediaSummary[]>> {
  const result = await db.execute(sql`
    select ma.person_id, t.name as media_type_name, m.status
    from public.media_assignments ma
    join public.access_media m on m.id = ma.media_id
    join public.media_types t on t.id = m.media_type_id
    where ma.person_id in (
        select jsonb_array_elements_text(${JSON.stringify(personIds)}::jsonb)::uuid
      )
      and ma.ended_at is null
    order by ma.assigned_at desc, m.id
  `)
  const grouped = new Map<string, PersonMediaSummary[]>()
  for (const row of result.rows as PersonMediaRow[]) {
    const items = grouped.get(row.person_id) ?? []
    items.push({ mediaTypeName: row.media_type_name, status: row.status })
    grouped.set(row.person_id, items)
  }
  return grouped
}

export async function loadAccessSummaries(
  db: Executor,
  personIds: string[],
): Promise<Map<string, AccessSummary>> {
  if (personIds.length === 0) return new Map()
  const required = await requiredFloorsByPerson(db, personIds)
  const accessible = await accessibleNodesByPerson(db, personIds)
  const inProcess = await inProcessByPerson(db, personIds)
  const media = await activeMediaByPerson(db, personIds)
  const summaries = new Map<string, AccessSummary>()
  for (const id of personIds) {
    const accessSituation = calculateAccessSituation(
      required.get(id) ?? [],
      accessible.get(id) ?? [],
    )
    summaries.set(id, {
      accessSituation,
      inProcess: inProcess.get(id) ?? false,
      media: media.get(id) ?? [],
    })
  }
  return summaries
}
