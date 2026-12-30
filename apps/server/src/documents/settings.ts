import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import type { InstanceSettingsUpdateInput } from './schemas.js'

export type InstanceSettingsDto = {
  organizationName: string
  city: string
  replacementCost: string
  timezone: string
}

type SettingsRow = {
  organization_name: string
  city: string
  replacement_cost: string
  timezone: string
}

function toDto(row: SettingsRow): InstanceSettingsDto {
  return {
    organizationName: row.organization_name,
    city: row.city,
    replacementCost: row.replacement_cost,
    timezone: row.timezone,
  }
}

export async function getInstanceSettings(
  db: Executor,
): Promise<InstanceSettingsDto> {
  const result = await db.execute(sql`
    select organization_name, city, replacement_cost, timezone
    from public.instance_settings
    where id
  `)
  const row = result.rows[0] as SettingsRow | undefined
  if (!row) throw new Error('Instance settings row is missing')
  return toDto(row)
}

export async function updateInstanceSettings(
  db: Database,
  actor: Actor,
  input: InstanceSettingsUpdateInput,
): Promise<InstanceSettingsDto> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`
      update public.instance_settings
      set
        organization_name = coalesce(${input.organizationName ?? null}::text, organization_name),
        city = coalesce(${input.city ?? null}::text, city),
        replacement_cost = coalesce(${input.replacementCost ?? null}::text, replacement_cost),
        timezone = coalesce(${input.timezone ?? null}::text, timezone)
      where id
    `)
    await recordAudit(tx, {
      actorId: actor.id,
      entityType: 'instance_settings',
      entityId: 'default',
      action: 'updated',
      data: { ...input },
    })
    return getInstanceSettings(tx)
  })
}
