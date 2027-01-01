import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'

export async function ensureAdminExists(tx: Executor): Promise<void> {
  const result = await tx.execute(sql`
    select count(*)::int as count
    from public.users u
    join public.roles r on r.id = u.role_id and r.is_active
    where u.is_active
      and u.deleted_at is null
      and exists (
        select 1 from public.role_capabilities rc
        where rc.role_id = r.id and rc.capability_code = 'users.manage'
      )
      and exists (
        select 1 from public.role_capabilities rc
        where rc.role_id = r.id and rc.capability_code = 'roles.manage'
      )
  `)
  const count = (result.rows[0] as { count: number } | undefined)?.count ?? 0
  if (count === 0) {
    throw new AppError(
      409,
      'last_admin_protected',
      'La instancia debe conservar una cuenta administradora activa',
    )
  }
}
