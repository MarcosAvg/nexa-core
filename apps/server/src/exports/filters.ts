import { sql } from 'drizzle-orm'

import type { Database } from '../db/client.js'

export type NameTable =
  'organizational_units' | 'buildings' | 'floors' | 'media_types'

export async function loadNameMap(
  db: Database,
  table: NameTable,
): Promise<Map<string, string>> {
  const rows = await db.execute(
    sql`select id, name from public.${sql.identifier(table)}`,
  )
  return new Map(
    (rows.rows as Array<{ id: string; name: string }>).map((row) => [
      row.id,
      row.name,
    ]),
  )
}

export function describeFilter(
  label: string,
  values: string[] | undefined,
  names?: Map<string, string>,
): string | null {
  if (!values || values.length === 0) return null
  const rendered = values.map((value) => names?.get(value) ?? value).join(', ')
  return `${label}: ${rendered}`
}

export function describeMappedFilter(
  label: string,
  values: string[] | undefined,
  labels: Record<string, string>,
): string | null {
  if (!values || values.length === 0) return null
  const rendered = values.map((value) => labels[value] ?? value).join(', ')
  return `${label}: ${rendered}`
}

export function filterList(parts: Array<string | null>): string[] {
  return parts.filter((part): part is string => Boolean(part))
}

export function describeSearch(search: string | undefined): string | null {
  return search ? `Búsqueda: “${search}”` : null
}
