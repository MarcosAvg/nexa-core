import { sql } from 'drizzle-orm'

import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import type { Actor } from './authorization.js'
import { generateSessionToken, hashSessionToken } from './tokens.js'

export type SessionContext = {
  ip?: string | null
  userAgent?: string | null
}

export type ResolvedSession = {
  sessionId: string
  actor: Actor
}

type SessionRow = {
  session_id: string
  user_id: string
  email: string
  full_name: string
  role_id: string | null
  role_name: string | null
  capabilities: string[] | null
  has_global_scope: boolean
  needs_touch: boolean
}

export async function createSession(
  db: Database,
  userId: string,
  config: AppConfig,
): Promise<{ id: string; token: string }> {
  const token = generateSessionToken()
  const tokenHash = hashSessionToken(token)
  const result = await db.execute(sql`
    insert into public.sessions (user_id, token_hash, expires_at)
    values (
      ${userId},
      ${tokenHash},
      now() + ${config.SESSION_ABSOLUTE_TTL_HOURS} * interval '1 hour'
    )
    returning id
  `)
  const row = result.rows[0] as { id: string } | undefined
  if (!row) throw new Error('Session could not be created')
  return { id: row.id, token }
}

export async function resolveSession(
  db: Database,
  token: string,
  config: AppConfig,
): Promise<ResolvedSession | null> {
  const tokenHash = hashSessionToken(token)
  const result = await db.execute(sql`
    select
      s.id as session_id,
      u.id as user_id,
      u.email,
      u.full_name,
      r.id as role_id,
      r.name as role_name,
      coalesce((
        select array_agg(rc.capability_code order by rc.capability_code)
        from public.role_capabilities rc
        where rc.role_id = r.id
      ), '{}') as capabilities,
      u.has_global_scope,
      s.last_seen_at < now() - ${config.SESSION_TOUCH_INTERVAL_SECONDS}
        * interval '1 second' as needs_touch
    from public.sessions s
    join public.users u on u.id = s.user_id
    left join public.roles r on r.id = u.role_id and r.is_active
    where s.token_hash = ${tokenHash}
      and s.revoked_at is null
      and s.expires_at > now()
      and s.last_seen_at > now() - ${config.SESSION_IDLE_TTL_HOURS}
        * interval '1 hour'
      and u.is_active
      and u.deleted_at is null
    limit 1
  `)
  const row = result.rows[0] as SessionRow | undefined
  if (!row) return null

  if (row.needs_touch) {
    await db.execute(sql`
      update public.sessions
      set last_seen_at = now()
      where id = ${row.session_id}
    `)
  }

  return {
    sessionId: row.session_id,
    actor: {
      id: row.user_id,
      email: row.email,
      fullName: row.full_name,
      roleId: row.role_id,
      roleName: row.role_name,
      capabilities: row.capabilities ?? [],
      hasGlobalScope: row.has_global_scope,
    },
  }
}

export async function revokeSessionByToken(
  db: Database,
  token: string,
): Promise<void> {
  const tokenHash = hashSessionToken(token)
  await db.execute(sql`
    update public.sessions
    set revoked_at = now()
    where token_hash = ${tokenHash} and revoked_at is null
  `)
}
