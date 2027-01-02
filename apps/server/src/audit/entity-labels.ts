import { sql, type SQL } from 'drizzle-orm'

import type { Database } from '../db/client.js'

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type LabelQuery = (ids: SQL) => SQL

const LABEL_QUERIES: Record<string, LabelQuery> = {
  user: (ids) => sql`
    select id::text as id,
      coalesce(nullif(btrim(full_name), ''), email) as label
    from public.users
    where id in (${ids})
  `,
  role: (ids) => sql`
    select id::text as id, name as label
    from public.roles
    where id in (${ids})
  `,
  personnel: (ids) => sql`
    select id::text as id,
      nullif(btrim(coalesce(first_name, '') || ' ' || coalesce(last_name, '')), '')
        as label
    from public.personnel
    where id in (${ids})
  `,
  access_media: (ids) => sql`
    select m.id::text as id,
      coalesce(nullif(btrim(m.identifier), ''), mt.name) as label
    from public.access_media m
    join public.media_types mt on mt.id = m.media_type_id
    where m.id in (${ids})
  `,
  media_type: (ids) => sql`
    select id::text as id, name as label
    from public.media_types
    where id in (${ids})
  `,
  media_assignment: (ids) => sql`
    select ma.id::text as id,
      coalesce(
        nullif(btrim(m.identifier), ''),
        nullif(btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')), '')
      ) as label
    from public.media_assignments ma
    join public.access_media m on m.id = ma.media_id
    join public.personnel p on p.id = ma.person_id
    where ma.id in (${ids})
  `,
  building: (ids) => sql`
    select id::text as id, name as label
    from public.buildings
    where id in (${ids})
  `,
  floor: (ids) => sql`
    select id::text as id, name as label
    from public.floors
    where id in (${ids})
  `,
  special_access: (ids) => sql`
    select id::text as id, name as label
    from public.special_accesses
    where id in (${ids})
  `,
  organizational_unit: (ids) => sql`
    select id::text as id, name as label
    from public.organizational_units
    where id in (${ids})
  `,
  schedule: (ids) => sql`
    select id::text as id, name as label
    from public.schedules
    where id in (${ids})
  `,
  document_template: (ids) => sql`
    select id::text as id, name as label
    from public.document_templates
    where id in (${ids})
  `,
  signed_document: (ids) => sql`
    select sd.id::text as id,
      nullif(btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')), '')
        as label
    from public.signed_documents sd
    join public.personnel p on p.id = sd.person_id
    where sd.id in (${ids})
  `,
  provisional_access_entry: (ids) => sql`
    select e.id::text as id,
      nullif(btrim(
        coalesce(p.first_name, e.external_first_name, '') || ' ' ||
        coalesce(p.last_name, e.external_last_name, '')
      ), '') as label
    from public.provisional_access_entries e
    left join public.personnel p on p.id = e.person_id
    where e.id in (${ids})
  `,
  temporary_access_pass: (ids) => sql`
    select tp.id::text as id,
      nullif(btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')), '')
        as label
    from public.temporary_access_passes tp
    join public.personnel p on p.id = tp.person_id
    where tp.id in (${ids})
  `,
  provisional_access_reason: (ids) => sql`
    select id::text as id, name as label
    from public.provisional_access_reasons
    where id in (${ids})
  `,
  directory_contact: (ids) => sql`
    select p.id::text as id,
      nullif(btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')), '')
        as label
    from public.personnel p
    where p.id in (${ids})
  `,
}

async function resolveLabelsForType(
  db: Database,
  type: string,
  ids: string[],
): Promise<Map<string, string>> {
  const query = LABEL_QUERIES[type]
  if (!query || ids.length === 0) return new Map()
  const list = sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  )
  const result = await db.execute(query(list))
  const labels = new Map<string, string>()
  for (const row of result.rows as Array<{
    id: string
    label: string | null
  }>) {
    const label = row.label?.trim()
    if (label) labels.set(row.id, label)
  }
  return labels
}

export async function resolveEntityLabels(
  db: Database,
  rows: Array<{ entity_type: string; entity_id: string }>,
): Promise<Map<string, string>> {
  const idsByType = new Map<string, Set<string>>()
  for (const row of rows) {
    if (!UUID_RE.test(row.entity_id)) continue
    if (!LABEL_QUERIES[row.entity_type]) continue
    const ids = idsByType.get(row.entity_type) ?? new Set<string>()
    ids.add(row.entity_id)
    idsByType.set(row.entity_type, ids)
  }
  const labels = new Map<string, string>()
  await Promise.all(
    [...idsByType].map(async ([type, ids]) => {
      const resolved = await resolveLabelsForType(db, type, [...ids])
      for (const [id, label] of resolved) {
        labels.set(`${type}:${id}`, label)
      }
    }),
  )
  return labels
}
