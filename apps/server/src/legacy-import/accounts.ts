import { randomBytes } from 'node:crypto'

import { sql } from 'drizzle-orm'

import { hashPassword } from '../auth/password.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import {
  loadIdMap,
  loadRows,
  putIdMap,
  type ProgressReporter,
} from './store.js'

const ROLE_BY_OLD_ROLE: Record<string, string> = {
  admin: 'Administrador',
  operator: 'Gestor de accesos',
  viewer: 'Consulta',
}

export type ImportedAccount = {
  profileId: string
  email: string
  fullName: string
  roleName: string
  userId: string
  created: boolean
  temporaryPassword?: string
}

async function roleIdsByLowerName(tx: Executor): Promise<Map<string, string>> {
  const result = await tx.execute(sql`select id, name from public.roles`)
  return new Map(
    (result.rows as Array<{ id: string; name: string }>).map((row) => [
      row.name.toLowerCase(),
      row.id,
    ]),
  )
}

async function findUserIdByEmail(
  tx: Executor,
  email: string,
): Promise<string | null> {
  const result = await tx.execute(sql`
    select id from public.users
    where lower(email) = lower(${email}) and deleted_at is null
    limit 1
  `)
  return (result.rows[0] as { id: string } | undefined)?.id ?? null
}

async function insertUser(
  tx: Executor,
  input: {
    profile: Record<string, unknown>
    profileId: string
    email: string
    fullName: string
    roleId: string
  },
): Promise<string> {
  const temporaryPassword = randomBytes(18).toString('base64url')
  const passwordHash = await hashPassword(temporaryPassword)
  const { profile } = input
  const createdAt = profile.created_at
    ? new Date(String(profile.created_at)).toISOString()
    : new Date().toISOString()
  const updatedAt = profile.updated_at
    ? new Date(String(profile.updated_at)).toISOString()
    : createdAt
  await tx.execute(sql`
    insert into public.users (
      id, email, full_name, password_hash, is_active, role_id,
      has_global_scope, created_at, updated_at
    ) values (
      ${input.profileId}, ${input.email}, ${input.fullName}, ${passwordHash},
      true, ${input.roleId}, true, ${createdAt}::timestamptz,
      ${updatedAt}::timestamptz
    )
    on conflict (id) do nothing
  `)
  return temporaryPassword
}

function sanitized(
  accounts: ImportedAccount[],
): Array<Record<string, unknown>> {
  return accounts.map((account) => ({
    profileId: account.profileId,
    email: account.email,
    fullName: account.fullName,
    roleName: account.roleName,
    userId: account.userId,
    created: account.created,
  }))
}

function roleForProfile(
  profile: Record<string, unknown>,
  roles: Map<string, string>,
): { roleName: string; roleId: string } {
  const roleName = ROLE_BY_OLD_ROLE[String(profile.role ?? '')] ?? 'Consulta'
  const roleId = roles.get(roleName.toLowerCase())
  if (!roleId) {
    throw new AppError(
      409,
      'role_missing',
      `Falta el rol "${roleName}"; completa la instalación inicial antes de importar cuentas`,
    )
  }
  return { roleName, roleId }
}

async function processProfile(
  tx: Executor,
  profile: Record<string, unknown>,
  roles: Map<string, string>,
  existingMap: Map<string, string>,
): Promise<ImportedAccount | null> {
  const profileId = String(profile.id)
  const email = String(profile.email ?? '')
    .trim()
    .toLowerCase()
  if (!email) return null
  const { roleName, roleId } = roleForProfile(profile, roles)
  const fullName = String(profile.full_name ?? email).trim() || email
  const existingId =
    (await findUserIdByEmail(tx, email)) ?? existingMap.get(profileId)
  if (existingId) {
    await putIdMap(tx, {
      sourceTable: 'profiles',
      sourceId: profileId,
      targetTable: 'users',
      targetId: existingId,
    })
    return {
      profileId,
      email,
      fullName,
      roleName,
      userId: existingId,
      created: false,
    }
  }
  const temporaryPassword = await insertUser(tx, {
    profile,
    profileId,
    email,
    fullName,
    roleId,
  })
  await putIdMap(tx, {
    sourceTable: 'profiles',
    sourceId: profileId,
    targetTable: 'users',
    targetId: profileId,
  })
  return {
    profileId,
    email,
    fullName,
    roleName,
    userId: profileId,
    created: true,
    temporaryPassword,
  }
}

export async function importAccounts(
  tx: Executor,
  onProgress?: ProgressReporter,
): Promise<{
  processed: number
  accounts: ImportedAccount[]
  details: Record<string, unknown>
}> {
  const profiles = await loadRows(tx, 'profiles')
  const roles = await roleIdsByLowerName(tx)
  const existingMap = await loadIdMap(tx, 'profiles', 'users')
  const accounts: ImportedAccount[] = []
  for (const [index, profile] of profiles.entries()) {
    const account = await processProfile(tx, profile, roles, existingMap)
    if (account) accounts.push(account)
    await onProgress?.(index + 1)
  }
  return {
    processed: accounts.length,
    accounts,
    details: { accounts: sanitized(accounts) },
  }
}
