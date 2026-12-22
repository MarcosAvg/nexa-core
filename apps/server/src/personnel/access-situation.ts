import { sql } from 'drizzle-orm'

import {
  loadAuthorizedAccessByPerson,
  loadEffectiveAccessByPerson,
} from '../access/nodes.js'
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
  authorizedAccessNodeIds: string[]
  effectiveAccessNodeIds: string[]
}

export function calculateAccessSituation(
  authorizedNodeIds: string[],
  effectiveNodeIds: string[],
): AccessSituation {
  if (authorizedNodeIds.length === 0) return 'without_access'
  const authorized = new Set(authorizedNodeIds)
  const effective = new Set(effectiveNodeIds.filter((id) => authorized.has(id)))
  if (effective.size === 0) return 'without_access'
  return [...authorized].every((id) => effective.has(id))
    ? 'complete'
    : 'partial'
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
  const authorized = await loadAuthorizedAccessByPerson(db, personIds)
  const effective = await loadEffectiveAccessByPerson(db, personIds)
  const inProcess = await inProcessByPerson(db, personIds)
  const media = await activeMediaByPerson(db, personIds)
  const summaries = new Map<string, AccessSummary>()
  for (const id of personIds) {
    const authorizedAccessNodeIds = authorized.get(id) ?? []
    const effectiveAccessNodeIds = effective.get(id) ?? []
    summaries.set(id, {
      accessSituation: calculateAccessSituation(
        authorizedAccessNodeIds,
        effectiveAccessNodeIds,
      ),
      inProcess: inProcess.get(id) ?? false,
      media: media.get(id) ?? [],
      authorizedAccessNodeIds,
      effectiveAccessNodeIds,
    })
  }
  return summaries
}
