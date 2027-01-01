import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { AppConfig } from '../config.js'
import type { Database, Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { loadActorById } from './actor.js'
import type { Actor } from './authorization.js'
import { assertNotLocked, recordLoginAttempt } from './lockout.js'
import { hashPassword, verifyPasswordOrDummy } from './password.js'
import type { LoginInput, SetupInput } from './schemas.js'
import {
  createSession,
  resolveSession,
  revokeSessionByToken,
  type SessionContext,
} from './sessions.js'

const SETUP_LOCK_KEY = 1_147_365_203 // "NEXA-SETUP"

type UserRow = {
  id: string
  email: string
  full_name: string
  password_hash: string
  is_active: boolean
}

type SetupStatus = { required: boolean }

export type AuthResult = {
  actor: Actor
  token: string
}

async function ensureAdministratorRole(tx: Executor): Promise<string> {
  const existing = await tx.execute(sql`
    select id from public.roles where lower(name) = 'administrador' limit 1
  `)
  const existingRow = existing.rows[0] as { id: string } | undefined
  let roleId = existingRow?.id
  if (!roleId) {
    const created = await tx.execute(sql`
      insert into public.roles (name, description)
      values ('Administrador', 'Acceso total a la instancia')
      returning id
    `)
    const createdRow = created.rows[0] as { id: string } | undefined
    if (!createdRow)
      throw new Error('The administrator role could not be created')
    roleId = createdRow.id
  }
  await tx.execute(sql`
    insert into public.role_capabilities (role_id, capability_code)
    select ${roleId}, code from public.capabilities
    on conflict (role_id, capability_code) do nothing
  `)
  return roleId
}

async function setupStatus(db: Database): Promise<SetupStatus> {
  const result = await db.execute(
    sql`select count(*)::int as count from public.users where deleted_at is null`,
  )
  const count = (result.rows[0] as { count: number } | undefined)?.count ?? 0
  return { required: count === 0 }
}

async function setup(
  db: Database,
  config: AppConfig,
  input: SetupInput,
): Promise<AuthResult> {
  const passwordHash = await hashPassword(input.password)

  const userId = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${SETUP_LOCK_KEY})`)
    const countResult = await tx.execute(
      sql`select count(*)::int as count from public.users where deleted_at is null`,
    )
    const count =
      (countResult.rows[0] as { count: number } | undefined)?.count ?? 0
    if (count > 0) {
      throw new AppError(
        409,
        'setup_complete',
        'La instancia ya tiene usuarios',
      )
    }

    const roleId = await ensureAdministratorRole(tx)
    const created = await tx.execute(sql`
      insert into public.users (email, full_name, password_hash, role_id, has_global_scope)
      values (${input.email}, ${input.fullName}, ${passwordHash}, ${roleId}, true)
      returning id
    `)
    const row = created.rows[0] as { id: string } | undefined
    if (!row) throw new Error('The first administrator could not be created')
    await recordAudit(tx, {
      actorId: row.id,
      entityType: 'user',
      entityId: row.id,
      action: 'created',
      data: { setup: true },
    })
    return row.id
  })

  const actor = await loadActorById(db, userId)
  if (!actor) throw new Error('The first administrator could not be loaded')

  const session = await createSession(db, actor.id, config)
  return { actor, token: session.token }
}

async function login(
  db: Database,
  config: AppConfig,
  input: LoginInput,
  context: SessionContext,
): Promise<AuthResult> {
  const ip = context.ip ?? null
  await assertNotLocked(db, config, input.email, ip)

  const result = await db.execute(sql`
    select id, email, full_name, password_hash, is_active
    from public.users
    where lower(email) = ${input.email.toLowerCase()} and deleted_at is null
    limit 1
  `)
  const user = result.rows[0] as UserRow | undefined
  const valid = await verifyPasswordOrDummy(
    user?.password_hash ?? null,
    input.password,
  )

  if (!user || !valid || !user.is_active) {
    await recordLoginAttempt(db, input.email, ip, false)
    throw new AppError(
      401,
      'invalid_credentials',
      'Correo o contraseña incorrectos',
    )
  }

  await recordLoginAttempt(db, input.email, ip, true)
  const actor = await loadActorById(db, user.id)
  if (!actor) throw new Error('The authenticated account could not be loaded')
  const session = await createSession(db, user.id, config)
  return { actor, token: session.token }
}

async function logout(db: Database, token: string | undefined): Promise<void> {
  if (!token) return
  await revokeSessionByToken(db, token)
}

type AuthService = {
  setupStatus: () => Promise<SetupStatus>
  setup: (input: SetupInput, config: AppConfig) => Promise<AuthResult>
  login: (input: LoginInput, context: SessionContext) => Promise<AuthResult>
  logout: (token: string | undefined) => Promise<void>
  resolveSession: (token: string) => Promise<Actor | null>
}

export function createAuthService({
  db,
  config,
}: {
  db: Database
  config: AppConfig
}): AuthService {
  return {
    setupStatus: () => setupStatus(db),
    setup: (input) => setup(db, config, input),
    login: (input, context) => login(db, config, input, context),
    logout: (token) => logout(db, token),
    resolveSession: async (token) => {
      const resolved = await resolveSession(db, token, config)
      return resolved?.actor ?? null
    },
  }
}

export type { AuthService }
