import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { isForeignKeyViolation, isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp } from '../http/time.js'
import {
  offsetOf,
  pageResult,
  type PageResult,
  type Pagination,
} from '../http/pagination.js'
import { ensureAdminExists } from './admins.js'
import type { RoleCreateInput, RoleUpdateInput } from './schemas.js'

export type RoleDto = {
  id: string
  name: string
  description: string | null
  isActive: boolean
  capabilityCodes: string[]
  createdAt: string
  updatedAt: string
}

type RoleRow = {
  id: string
  name: string
  description: string | null
  is_active: boolean
  capability_codes: string[] | null
  created_at: Date
  updated_at: Date
}

const ROLE_SELECT = sql`
  select r.id, r.name, r.description, r.is_active, r.created_at, r.updated_at,
    coalesce((
      select array_agg(rc.capability_code order by rc.capability_code)
      from public.role_capabilities rc
      where rc.role_id = r.id
    ), '{}') as capability_codes
  from public.roles r
`

function toRoleDto(row: RoleRow): RoleDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isActive: row.is_active,
    capabilityCodes: row.capability_codes ?? [],
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
  }
}

async function loadRole(db: Executor, id: string): Promise<RoleDto | null> {
  const result = await db.execute(sql`
    ${ROLE_SELECT} where r.id = ${id} limit 1
  `)
  const row = result.rows[0] as RoleRow | undefined
  return row ? toRoleDto(row) : null
}

async function replaceCapabilities(
  tx: Executor,
  roleId: string,
  capabilityCodes: string[],
): Promise<void> {
  await tx.execute(
    sql`delete from public.role_capabilities where role_id = ${roleId}`,
  )
  const uniqueCodes = [...new Set(capabilityCodes)]
  if (uniqueCodes.length === 0) return
  await tx.execute(sql`
    insert into public.role_capabilities (role_id, capability_code)
    select ${roleId}, jsonb_array_elements_text(${JSON.stringify(uniqueCodes)}::jsonb)
  `)
}

export type CapabilityDto = { code: string; description: string }

export async function listCapabilities(db: Database): Promise<CapabilityDto[]> {
  const result = await db.execute(sql`
    select code, description from public.capabilities order by code
  `)
  return result.rows as CapabilityDto[]
}

export async function listRoles(
  db: Database,
  pagination: Pagination,
): Promise<PageResult<RoleDto>> {
  const result = await db.execute(sql`
    ${ROLE_SELECT}
    order by r.name, r.id
    limit ${pagination.pageSize} offset ${offsetOf(pagination.page, pagination.pageSize)}
  `)
  const count = await db.execute(
    sql`select count(*)::int as total from public.roles`,
  )
  const total = (count.rows[0] as { total: number } | undefined)?.total ?? 0
  return pageResult(
    (result.rows as RoleRow[]).map(toRoleDto),
    total,
    pagination,
  )
}

export async function getRole(db: Database, id: string): Promise<RoleDto> {
  const role = await loadRole(db, id)
  if (!role) throw new AppError(404, 'not_found', 'Rol no encontrado')
  return role
}

export async function createRole(
  db: Database,
  actor: Actor,
  input: RoleCreateInput,
): Promise<RoleDto> {
  try {
    return await db.transaction(async (tx) => {
      const created = await tx.execute(sql`
        insert into public.roles (name, description)
        values (${input.name}, ${input.description ?? null})
        returning id
      `)
      const row = created.rows[0] as { id: string } | undefined
      if (!row) throw new Error('Role could not be created')
      await replaceCapabilities(tx, row.id, input.capabilityCodes)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'role',
        entityId: row.id,
        action: 'created',
        data: { name: input.name, capabilityCodes: input.capabilityCodes },
      })
      const role = await loadRole(tx, row.id)
      if (!role) throw new Error('Role could not be loaded')
      return role
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'role_name_taken',
        'Ya existe un rol con ese nombre',
      )
    }
    throw error
  }
}

export async function updateRole(
  db: Database,
  actor: Actor,
  id: string,
  input: RoleUpdateInput,
): Promise<RoleDto> {
  try {
    return await db.transaction(async (tx) => {
      const name = input.name === undefined ? sql`name` : sql`${input.name}`
      const description =
        input.description === undefined
          ? sql`description`
          : input.description === null
            ? sql`null`
            : sql`${input.description}`
      const isActive =
        input.isActive === undefined ? sql`is_active` : sql`${input.isActive}`
      const result = await tx.execute(sql`
        update public.roles
        set name = ${name}, description = ${description}, is_active = ${isActive}
        where id = ${id}
        returning id
      `)
      if (result.rowCount === 0) {
        throw new AppError(404, 'not_found', 'Rol no encontrado')
      }
      if (input.capabilityCodes) {
        await replaceCapabilities(tx, id, input.capabilityCodes)
      }
      await ensureAdminExists(tx)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'role',
        entityId: id,
        action: 'updated',
        data: input,
      })
      const role = await loadRole(tx, id)
      if (!role) throw new Error('Role could not be loaded')
      return role
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'role_name_taken',
        'Ya existe un rol con ese nombre',
      )
    }
    throw error
  }
}

export async function deleteRole(
  db: Database,
  actor: Actor,
  id: string,
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const result = await tx.execute(
        sql`delete from public.roles where id = ${id} returning id`,
      )
      if (result.rowCount === 0) {
        throw new AppError(404, 'not_found', 'Rol no encontrado')
      }
      await ensureAdminExists(tx)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'role',
        entityId: id,
        action: 'deleted',
      })
    })
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new AppError(
        409,
        'role_in_use',
        'El rol tiene cuentas asignadas y no se puede eliminar',
      )
    }
    throw error
  }
}
