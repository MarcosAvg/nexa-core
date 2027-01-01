import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'
import type { Actor } from './authorization.js'

type ActorRow = {
  id: string
  email: string
  full_name: string
  role_id: string | null
  role_name: string | null
  capabilities: string[] | null
  has_global_scope: boolean
}

export async function loadActorById(
  db: Executor,
  userId: string,
): Promise<Actor | null> {
  const result = await db.execute(sql`
    select
      u.id,
      u.email,
      u.full_name,
      r.id as role_id,
      r.name as role_name,
      coalesce((
        select array_agg(rc.capability_code order by rc.capability_code)
        from public.role_capabilities rc
        where rc.role_id = r.id
      ), '{}') as capabilities,
      u.has_global_scope
    from public.users u
    left join public.roles r on r.id = u.role_id and r.is_active
    where u.id = ${userId} and u.deleted_at is null
    limit 1
  `)
  const row = result.rows[0] as ActorRow | undefined
  if (!row) return null
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    roleId: row.role_id,
    roleName: row.role_name,
    capabilities: row.capabilities ?? [],
    hasGlobalScope: row.has_global_scope,
  }
}
