import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { isForeignKeyViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import { ensureAdminExists } from './admins.js'
import { requireUser, type UserDto } from './users.js'

function userSnapshot(user: UserDto): Record<string, unknown> {
  return {
    email: user.email,
    fullName: user.fullName,
    roleId: user.roleId,
    roleName: user.roleName,
  }
}

async function archiveUser(
  tx: Executor,
  actor: Actor,
  user: UserDto,
): Promise<void> {
  const id = user.id
  await tx.execute(sql`
    update public.users
    set deleted_at = now(), is_active = false, role_id = null
    where id = ${id}
  `)
  await tx.execute(sql`
    update public.personnel set user_id = null where user_id = ${id}
  `)
  await tx.execute(sql`
    update public.sessions set revoked_at = now()
    where user_id = ${id} and revoked_at is null
  `)
  await tx.execute(sql`
    delete from public.user_scope_assignments where user_id = ${id}
  `)
  await tx.execute(sql`delete from public.notifications where user_id = ${id}`)
  await ensureAdminExists(tx)
  await recordAudit(tx, {
    actorId: actor.id,
    entityType: 'user',
    entityId: id,
    action: 'deleted',
    data: { ...userSnapshot(user), mode: 'archived' },
  })
}

export async function deleteUser(
  db: Database,
  actor: Actor,
  id: string,
): Promise<void> {
  if (id === actor.id) {
    throw new AppError(
      409,
      'self_deletion',
      'No puedes eliminar tu propia cuenta',
    )
  }
  try {
    await db.transaction(async (tx) => {
      const user = await requireUser(tx, id)
      await tx.execute(sql`delete from public.users where id = ${id}`)
      await ensureAdminExists(tx)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'user',
        entityId: id,
        action: 'deleted',
        data: { ...userSnapshot(user), mode: 'hard' },
      })
    })
    return
  } catch (error) {
    if (!isForeignKeyViolation(error)) throw error
  }
  await db.transaction(async (tx) => {
    const user = await requireUser(tx, id)
    await archiveUser(tx, actor, user)
  })
}
