import { sql } from 'drizzle-orm'

import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { AppError } from '../http/errors.js'

type CountRow = { count: number }

export async function assertNotLocked(
  db: Database,
  config: AppConfig,
  identifier: string,
  ip: string | null,
): Promise<void> {
  const windowMinutes = config.LOGIN_WINDOW_MINUTES
  const byIdentifier = await db.execute(sql`
    select count(*)::int as count
    from public.login_attempts
    where lower(identifier) = ${identifier.toLowerCase()}
      and not successful
      and attempted_at > now() - ${windowMinutes} * interval '1 minute'
  `)
  const identifierCount =
    (byIdentifier.rows[0] as CountRow | undefined)?.count ?? 0
  if (identifierCount >= config.LOGIN_MAX_ATTEMPTS) {
    throw new AppError(
      429,
      'too_many_attempts',
      'Demasiados intentos. Espera unos minutos antes de volver a intentar.',
    )
  }

  if (ip === null) return
  const byIp = await db.execute(sql`
    select count(*)::int as count
    from public.login_attempts
    where ip_address = ${ip}
      and not successful
      and attempted_at > now() - ${windowMinutes} * interval '1 minute'
  `)
  const ipCount = (byIp.rows[0] as CountRow | undefined)?.count ?? 0
  if (ipCount >= config.LOGIN_MAX_IP_ATTEMPTS) {
    throw new AppError(
      429,
      'too_many_attempts',
      'Demasiados intentos. Espera unos minutos antes de volver a intentar.',
    )
  }
}

export async function recordLoginAttempt(
  db: Database,
  identifier: string,
  ip: string | null,
  successful: boolean,
): Promise<void> {
  await db.execute(sql`
    insert into public.login_attempts (identifier, ip_address, successful)
    values (${identifier.toLowerCase()}, ${ip}, ${successful})
  `)
}
