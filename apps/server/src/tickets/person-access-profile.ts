import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'

export async function loadPersonAccess(tx: Executor, personId: string) {
  const floors = await tx.execute(sql`
    select media_type_id, floor_id
    from public.person_floor_access
    where person_id = ${personId}
    order by media_type_id, floor_id
  `)
  const groupedFloors = new Map<string, string[]>()
  for (const row of floors.rows as Array<{
    media_type_id: string
    floor_id: string
  }>) {
    const ids = groupedFloors.get(row.media_type_id) ?? []
    ids.push(row.floor_id)
    groupedFloors.set(row.media_type_id, ids)
  }
  const specials = await tx.execute(sql`
    select media_type_id, special_access_id
    from public.person_special_access
    where person_id = ${personId}
    order by media_type_id, special_access_id
  `)
  const groupedSpecials = new Map<string, string[]>()
  for (const row of specials.rows as Array<{
    media_type_id: string
    special_access_id: string
  }>) {
    const ids = groupedSpecials.get(row.media_type_id) ?? []
    ids.push(row.special_access_id)
    groupedSpecials.set(row.media_type_id, ids)
  }
  return {
    floorAccess: [...groupedFloors].map(([mediaTypeId, floorIds]) => ({
      mediaTypeId,
      floorIds,
    })),
    specialAccess: [...groupedSpecials].map(
      ([mediaTypeId, specialAccessIds]) => ({
        mediaTypeId,
        specialAccessIds,
      }),
    ),
  }
}
