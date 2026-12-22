import { sql, type SQL } from 'drizzle-orm'

import type { Executor } from '../db/client.js'

export async function writePermissionNodes(
  tx: Executor,
  mediaId: string,
  nodes: string[],
): Promise<void> {
  await tx.execute(
    sql`delete from public.media_access_permissions where media_id = ${mediaId}`,
  )
  await tx.execute(sql`
    insert into public.media_access_permissions (media_id, location_node_id)
    select ${mediaId}, jsonb_array_elements_text(${JSON.stringify(nodes)}::jsonb)::uuid
  `)
}

export function optionalText(
  value: string | null | undefined,
  column: SQL,
): SQL {
  if (value === undefined) return column
  return value === null ? sql`null` : sql`${value}`
}
