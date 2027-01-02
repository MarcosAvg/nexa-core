import { sql } from 'drizzle-orm'

import type { Database } from '../db/client.js'
import { getInstanceSettings } from '../documents/settings.js'

export type UsageMediaTypeOption = {
  id: string
  name: string
}

export type MediaUsageOptionsDto = {
  mediaType: UsageMediaTypeOption | null
  defaultThreshold: number
}

async function findActiveMediaType(
  db: Database,
  id: string | null,
): Promise<UsageMediaTypeOption | null> {
  if (!id) return null
  const result = await db.execute(sql`
    select id, name
    from public.media_types
    where id = ${id} and is_active
    limit 1
  `)
  const row = result.rows[0] as UsageMediaTypeOption | undefined
  return row ?? null
}

export async function getMediaUsageOptions(
  db: Database,
): Promise<MediaUsageOptionsDto> {
  const settings = await getInstanceSettings(db)
  return {
    mediaType: await findActiveMediaType(db, settings.usageMediaTypeId),
    defaultThreshold: settings.usageThreshold,
  }
}
