import { sql } from 'drizzle-orm'

import type { Database } from '../../db/client.js'

export type RequesterAccount = {
  id: string
  fullName: string
  email: string
}

export type RequesterOption = RequesterAccount & {
  outOfScopeKeys: string[]
}

type RequesterRow = {
  id: string
  full_name: string
  email: string
}

export async function listRequesterAccounts(
  db: Database,
): Promise<RequesterAccount[]> {
  const result = await db.execute(sql`
    select u.id, u.full_name, u.email
    from public.users u
    join public.roles r on r.id = u.role_id and r.is_active
    join public.role_capabilities rc
      on rc.role_id = r.id and rc.capability_code = 'tickets.create'
    where u.is_active and u.deleted_at is null
    order by u.full_name, u.email
  `)
  return (result.rows as RequesterRow[]).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    email: row.email,
  }))
}
