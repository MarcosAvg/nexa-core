import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'

export type AccessSituation = 'without_access' | 'partial' | 'complete'

export type PersonMediaSummary = {
  mediaTypeId: string
  mediaTypeName: string
  mediaTypeColor: string
  status: string
}

export type FloorAccessItem = {
  mediaTypeId: string
  mediaTypeName: string
  buildingId: string
  buildingName: string
  floorId: string
  floorName: string
}

export type SpecialAccessItem = {
  specialAccessId: string
  name: string
  mediaTypeId: string
  mediaTypeName: string
  buildingId: string
  buildingName: string
}

export type AccessSummary = {
  accessSituation: AccessSituation
  inProcess: boolean
  media: PersonMediaSummary[]
  floorAccess: FloorAccessItem[]
  specialAccesses: SpecialAccessItem[]
}

export function calculateAccessSituation(
  requiredTypeIds: string[],
  readyTypeIds: string[],
): AccessSituation {
  if (requiredTypeIds.length === 0) return 'without_access'
  const ready = new Set(readyTypeIds)
  const covered = requiredTypeIds.filter((id) => ready.has(id)).length
  if (covered === 0) return 'without_access'
  return covered === requiredTypeIds.length ? 'complete' : 'partial'
}

const idList = (personIds: string[]) => JSON.stringify(personIds)

async function floorAccessByPerson(
  db: Executor,
  personIds: string[],
): Promise<Map<string, FloorAccessItem[]>> {
  const result = await db.execute(sql`
    select pfa.person_id, pfa.media_type_id, mt.name as media_type_name,
      b.id as building_id, b.name as building_name,
      f.id as floor_id, f.name as floor_name
    from public.person_floor_access pfa
    join public.media_types mt on mt.id = pfa.media_type_id
    join public.floors f on f.id = pfa.floor_id
    join public.buildings b on b.id = f.building_id
    where pfa.person_id in (
      select jsonb_array_elements_text(${idList(personIds)}::jsonb)::uuid
    )
    order by b.name, mt.name, f.name
  `)
  const grouped = new Map<string, FloorAccessItem[]>()
  for (const row of result.rows as Array<{
    person_id: string
    media_type_id: string
    media_type_name: string
    building_id: string
    building_name: string
    floor_id: string
    floor_name: string
  }>) {
    const list = grouped.get(row.person_id) ?? []
    list.push({
      mediaTypeId: row.media_type_id,
      mediaTypeName: row.media_type_name,
      buildingId: row.building_id,
      buildingName: row.building_name,
      floorId: row.floor_id,
      floorName: row.floor_name,
    })
    grouped.set(row.person_id, list)
  }
  return grouped
}

async function specialAccessByPerson(
  db: Executor,
  personIds: string[],
): Promise<Map<string, SpecialAccessItem[]>> {
  const result = await db.execute(sql`
    select psa.person_id, sa.id as special_access_id, sa.name,
      psa.media_type_id, mt.name as media_type_name,
      b.id as building_id, b.name as building_name
    from public.person_special_access psa
    join public.special_accesses sa on sa.id = psa.special_access_id
    join public.media_types mt on mt.id = psa.media_type_id
    join public.buildings b on b.id = sa.building_id
    where psa.person_id in (
      select jsonb_array_elements_text(${idList(personIds)}::jsonb)::uuid
    )
    order by b.name, mt.name, sa.name
  `)
  const grouped = new Map<string, SpecialAccessItem[]>()
  for (const row of result.rows as Array<{
    person_id: string
    special_access_id: string
    name: string
    media_type_id: string
    media_type_name: string
    building_id: string
    building_name: string
  }>) {
    const list = grouped.get(row.person_id) ?? []
    list.push({
      specialAccessId: row.special_access_id,
      name: row.name,
      mediaTypeId: row.media_type_id,
      mediaTypeName: row.media_type_name,
      buildingId: row.building_id,
      buildingName: row.building_name,
    })
    grouped.set(row.person_id, list)
  }
  return grouped
}

async function readyTypesByPerson(
  db: Executor,
  personIds: string[],
): Promise<Map<string, string[]>> {
  const result = await db.execute(sql`
    select distinct ma.person_id, m.media_type_id
    from public.media_assignments ma
    join public.access_media m on m.id = ma.media_id
    join public.media_types mt on mt.id = m.media_type_id
    where ma.person_id in (
        select jsonb_array_elements_text(${idList(personIds)}::jsonb)::uuid
      )
      and ma.ended_at is null
      and m.status = 'delivered'
      and (not mt.requires_programming or ma.programmed_at is not null)
  `)
  const grouped = new Map<string, string[]>()
  for (const row of result.rows as {
    person_id: string
    media_type_id: string
  }[]) {
    const list = grouped.get(row.person_id) ?? []
    list.push(row.media_type_id)
    grouped.set(row.person_id, list)
  }
  return grouped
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
          select 1
          from public.media_assignments ma
          join public.access_media m on m.id = ma.media_id
          where ma.person_id = p.id
            and ma.ended_at is null
            and ma.delivered_at is null
            and (
              exists (
                select 1 from public.person_floor_access pfa
                where pfa.person_id = p.id
                  and pfa.media_type_id = m.media_type_id
              )
              or exists (
                select 1 from public.person_special_access psa
                where psa.person_id = p.id
                  and psa.media_type_id = m.media_type_id
              )
            )
        )
      ) as in_process
    from public.personnel p
    where p.id in (
      select jsonb_array_elements_text(${idList(personIds)}::jsonb)::uuid
    )
  `)
  return new Map(
    (result.rows as { person_id: string; in_process: boolean }[]).map((row) => [
      row.person_id,
      row.in_process,
    ]),
  )
}

async function activeMediaByPerson(
  db: Executor,
  personIds: string[],
): Promise<Map<string, PersonMediaSummary[]>> {
  const result = await db.execute(sql`
    select ma.person_id, m.media_type_id, t.name as media_type_name,
      t.color as media_type_color, m.status
    from public.media_assignments ma
    join public.access_media m on m.id = ma.media_id
    join public.media_types t on t.id = m.media_type_id
    where ma.person_id in (
        select jsonb_array_elements_text(${idList(personIds)}::jsonb)::uuid
      )
      and ma.ended_at is null
    order by ma.assigned_at desc, m.id
  `)
  const grouped = new Map<string, PersonMediaSummary[]>()
  for (const row of result.rows as Array<{
    person_id: string
    media_type_id: string
    media_type_name: string
    media_type_color: string
    status: string
  }>) {
    const list = grouped.get(row.person_id) ?? []
    list.push({
      mediaTypeId: row.media_type_id,
      mediaTypeName: row.media_type_name,
      mediaTypeColor: row.media_type_color,
      status: row.status,
    })
    grouped.set(row.person_id, list)
  }
  return grouped
}

export async function loadAccessSummaries(
  db: Executor,
  personIds: string[],
): Promise<Map<string, AccessSummary>> {
  if (personIds.length === 0) return new Map()
  const [floorAccess, specialAccesses, readyTypes, inProcess, media] =
    await Promise.all([
      floorAccessByPerson(db, personIds),
      specialAccessByPerson(db, personIds),
      readyTypesByPerson(db, personIds),
      inProcessByPerson(db, personIds),
      activeMediaByPerson(db, personIds),
    ])
  const summaries = new Map<string, AccessSummary>()
  for (const id of personIds) {
    const floors = floorAccess.get(id) ?? []
    const specials = specialAccesses.get(id) ?? []
    const requiredTypes = [
      ...new Set([
        ...floors.map((item) => item.mediaTypeId),
        ...specials.map((item) => item.mediaTypeId),
      ]),
    ].sort()
    summaries.set(id, {
      accessSituation: calculateAccessSituation(
        requiredTypes,
        readyTypes.get(id) ?? [],
      ),
      inProcess: inProcess.get(id) ?? false,
      media: media.get(id) ?? [],
      floorAccess: floors,
      specialAccesses: specials,
    })
  }
  return summaries
}
