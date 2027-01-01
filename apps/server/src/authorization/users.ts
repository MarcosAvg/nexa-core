import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import { hashPassword } from '../auth/password.js'
import type { Database, Executor } from '../db/client.js'
import { isForeignKeyViolation, isUniqueViolation } from '../db/errors.js'
import { fuzzySearchCondition } from '../db/search.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp } from '../http/time.js'
import { offsetOf, pageResult, type PageResult } from '../http/pagination.js'
import { notify } from '../notifications/emit.js'
import { ensureAdminExists } from './admins.js'
import type { UserCreateInput, UserUpdateInput, UsersQuery } from './schemas.js'

export type UserDto = {
  id: string
  email: string
  fullName: string
  isActive: boolean
  roleId: string | null
  roleName: string | null
  hasGlobalScope: boolean
  createdAt: string
  updatedAt: string
}

type UserRow = {
  id: string
  email: string
  full_name: string
  is_active: boolean
  role_id: string | null
  role_name: string | null
  has_global_scope: boolean
  created_at: Date
  updated_at: Date
}

const USER_SELECT = sql`
  select u.id, u.email, u.full_name, u.is_active, u.role_id,
    r.name as role_name, u.has_global_scope, u.created_at, u.updated_at
  from public.users u
  left join public.roles r on r.id = u.role_id
`

function toUserDto(row: UserRow): UserDto {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    isActive: row.is_active,
    roleId: row.role_id,
    roleName: row.role_name,
    hasGlobalScope: row.has_global_scope,
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
  }
}

async function loadUser(db: Executor, id: string): Promise<UserDto | null> {
  const result = await db.execute(
    sql`${USER_SELECT} where u.id = ${id} and u.deleted_at is null limit 1`,
  )
  const row = result.rows[0] as UserRow | undefined
  return row ? toUserDto(row) : null
}

export async function requireUser(db: Executor, id: string): Promise<UserDto> {
  const user = await loadUser(db, id)
  if (!user) throw new AppError(404, 'not_found', 'Cuenta no encontrada')
  return user
}

async function requireRole(db: Executor, roleId: string): Promise<void> {
  const result = await db.execute(
    sql`select id from public.roles where id = ${roleId} limit 1`,
  )
  if (result.rowCount === 0) {
    throw new AppError(422, 'invalid_role', 'El rol seleccionado no existe')
  }
}

export async function listUsers(
  db: Database,
  query: UsersQuery,
): Promise<PageResult<UserDto>> {
  const search = query.search
    ? fuzzySearchCondition([sql`u.full_name`, sql`u.email`], query.search)
    : null
  const where = sql`where u.deleted_at is null${
    search ? sql` and ${search}` : sql``
  }`
  const rows = await db.execute(sql`
    ${USER_SELECT} ${where}
    order by u.email
    limit ${query.pageSize} offset ${offsetOf(query.page, query.pageSize)}
  `)
  const count = await db.execute(sql`
    select count(*)::int as total from public.users u ${where}
  `)
  const total = (count.rows[0] as { total: number } | undefined)?.total ?? 0
  return pageResult((rows.rows as UserRow[]).map(toUserDto), total, query)
}

export async function getUser(db: Database, id: string): Promise<UserDto> {
  return requireUser(db, id)
}

export async function createUser(
  db: Database,
  actor: Actor,
  input: UserCreateInput,
): Promise<UserDto> {
  const passwordHash = await hashPassword(input.password)
  try {
    return await db.transaction(async (tx) => {
      await requireRole(tx, input.roleId)
      const created = await tx.execute(sql`
        insert into public.users (
          email, full_name, password_hash, role_id, has_global_scope
        ) values (
          ${input.email}, ${input.fullName}, ${passwordHash}, ${input.roleId},
          ${input.hasGlobalScope}
        ) returning id
      `)
      const row = created.rows[0] as { id: string } | undefined
      if (!row) throw new Error('User could not be created')
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'user',
        entityId: row.id,
        action: 'created',
        data: {
          email: input.email,
          fullName: input.fullName,
          roleId: input.roleId,
          hasGlobalScope: input.hasGlobalScope,
        },
      })
      return requireUser(tx, row.id)
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'email_taken',
        'Ya existe una cuenta con ese correo',
      )
    }
    if (isForeignKeyViolation(error)) {
      throw new AppError(422, 'invalid_role', 'El rol seleccionado no existe')
    }
    throw error
  }
}

type UserUpdateContext = {
  tx: Executor
  actor: Actor
  id: string
  input: UserUpdateInput
  passwordHash?: string
}

async function applyUserUpdate({
  tx,
  actor,
  id,
  input,
  passwordHash,
}: UserUpdateContext): Promise<UserDto> {
  const values = {
    email: input.email ?? null,
    fullName: input.fullName ?? null,
    passwordHash: passwordHash ?? null,
    roleId: input.roleId ?? null,
    isActive: input.isActive ?? null,
    hasGlobalScope: input.hasGlobalScope ?? null,
  }
  await tx.execute(sql`
    update public.users
    set
      email = coalesce(${values.email}::text, email),
      full_name = coalesce(${values.fullName}::text, full_name),
      password_hash = coalesce(${values.passwordHash}::text, password_hash),
      role_id = coalesce(${values.roleId}::uuid, role_id),
      is_active = coalesce(${values.isActive}::boolean, is_active),
      has_global_scope = coalesce(${values.hasGlobalScope}::boolean, has_global_scope)
    where id = ${id}
  `)
  await ensureAdminExists(tx)
  await recordAudit(tx, {
    actorId: actor.id,
    entityType: 'user',
    entityId: id,
    action: 'updated',
    data: {
      email: input.email,
      fullName: input.fullName,
      roleId: input.roleId,
      isActive: input.isActive,
      hasGlobalScope: input.hasGlobalScope,
      passwordChanged: Boolean(input.password),
    },
  })
  if (input.roleId !== undefined || input.hasGlobalScope !== undefined) {
    await notify(tx, {
      userId: id,
      eventType: 'account.updated',
      resourceType: 'user',
      resourceId: id,
    })
  }
  return requireUser(tx, id)
}

export async function updateUser(
  db: Database,
  actor: Actor,
  id: string,
  input: UserUpdateInput,
): Promise<UserDto> {
  if (id === actor.id && input.isActive === false) {
    throw new AppError(
      409,
      'self_deactivation',
      'No puedes desactivar tu propia cuenta',
    )
  }
  const passwordHash = input.password
    ? await hashPassword(input.password)
    : undefined
  try {
    return await db.transaction(async (tx) => {
      await requireUser(tx, id)
      if (input.roleId) await requireRole(tx, input.roleId)
      return applyUserUpdate({ tx, actor, id, input, passwordHash })
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'email_taken',
        'Ya existe una cuenta con ese correo',
      )
    }
    if (isForeignKeyViolation(error)) {
      throw new AppError(422, 'invalid_role', 'El rol seleccionado no existe')
    }
    throw error
  }
}
