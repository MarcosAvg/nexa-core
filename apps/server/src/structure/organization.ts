import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  matchesOrganizationalUnit,
  organizationalScopeCondition,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { isForeignKeyViolation, isTriggerException } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import type { OrgUnitCreateInput, OrgUnitUpdateInput } from './schemas.js'

export type OrgUnitDto = {
  id: string
  parentId: string | null
  unitTypeId: string
  name: string
  isActive: boolean
}

type UnitRow = {
  id: string
  parent_id: string | null
  unit_type_id: string
  name: string
  is_active: boolean
}

const UNIT_SELECT = sql`
  select id, parent_id, unit_type_id, name, is_active
  from public.organizational_units
`

function toUnitDto(row: UnitRow): OrgUnitDto {
  return {
    id: row.id,
    parentId: row.parent_id,
    unitTypeId: row.unit_type_id,
    name: row.name,
    isActive: row.is_active,
  }
}

export async function listOrgUnits(
  db: Database,
  actor: Actor,
): Promise<OrgUnitDto[]> {
  const scope = await loadScope(db, actor)
  const where = organizationalScopeCondition(scope, sql`id`)
  const result = await db.execute(sql`
    ${UNIT_SELECT} where ${where} order by name, id
  `)
  return (result.rows as UnitRow[]).map(toUnitDto)
}

async function loadUnit(db: Executor, id: string): Promise<UnitRow> {
  const result = await db.execute(sql`${UNIT_SELECT} where id = ${id} limit 1`)
  const row = result.rows[0] as UnitRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Unidad no encontrada')
  return row
}

async function requireUnitType(db: Executor, id: string): Promise<void> {
  const result = await db.execute(
    sql`select id from public.organizational_unit_types where id = ${id} limit 1`,
  )
  if (result.rowCount === 0) {
    throw new AppError(422, 'invalid_type', 'El tipo de unidad no existe')
  }
}

function hierarchyError(error: unknown): never {
  if (error instanceof AppError) throw error
  if (isTriggerException(error) || isForeignKeyViolation(error)) {
    throw new AppError(422, 'invalid_hierarchy', 'La jerarquía no es válida')
  }
  throw error
}

export async function createOrgUnit(
  db: Database,
  actor: Actor,
  input: OrgUnitCreateInput,
): Promise<OrgUnitDto> {
  const scope = await loadScope(db, actor)
  const parentId = input.parentId ?? null
  try {
    return await db.transaction(async (tx) => {
      await requireUnitType(tx, input.unitTypeId)
      if (parentId) await loadUnit(tx, parentId)
      const canCreate =
        (parentId === null && scope.hasGlobalScope) ||
        (parentId !== null && matchesOrganizationalUnit(scope, parentId))
      if (!canCreate) {
        throw new AppError(
          403,
          'forbidden',
          'La unidad está fuera de tu alcance',
        )
      }
      const result = await tx.execute(sql`
        insert into public.organizational_units (parent_id, unit_type_id, name)
        values (${parentId}, ${input.unitTypeId}, ${input.name}) returning id
      `)
      const id = (result.rows[0] as { id: string }).id
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'organizational_unit',
        entityId: id,
        action: 'created',
        data: input,
      })
      return toUnitDto(await loadUnit(tx, id))
    })
  } catch (error) {
    hierarchyError(error)
  }
}

export async function updateOrgUnit(
  db: Database,
  actor: Actor,
  id: string,
  input: OrgUnitUpdateInput,
): Promise<OrgUnitDto> {
  const scope = await loadScope(db, actor)
  if (!matchesOrganizationalUnit(scope, id)) {
    throw new AppError(404, 'not_found', 'Unidad no encontrada')
  }
  try {
    return await db.transaction(async (tx) => {
      const current = await loadUnit(tx, id)
      const unitTypeId = input.unitTypeId ?? current.unit_type_id
      const parentId =
        input.parentId === undefined ? current.parent_id : input.parentId
      await requireUnitType(tx, unitTypeId)
      if (parentId) await loadUnit(tx, parentId)
      if (parentId && !matchesOrganizationalUnit(scope, parentId)) {
        throw new AppError(
          403,
          'forbidden',
          'La unidad padre está fuera de tu alcance',
        )
      }
      await tx.execute(sql`
        update public.organizational_units
        set
          unit_type_id = ${unitTypeId},
          parent_id = ${parentId},
          name = ${input.name ?? current.name},
          is_active = ${input.isActive ?? current.is_active}
        where id = ${id}
      `)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'organizational_unit',
        entityId: id,
        action: 'updated',
        data: input,
      })
      return toUnitDto(await loadUnit(tx, id))
    })
  } catch (error) {
    hierarchyError(error)
  }
}

export async function deleteOrgUnit(
  db: Database,
  actor: Actor,
  id: string,
): Promise<void> {
  const scope = await loadScope(db, actor)
  if (!matchesOrganizationalUnit(scope, id)) {
    throw new AppError(404, 'not_found', 'Unidad no encontrada')
  }
  try {
    await db.transaction(async (tx) => {
      const result = await tx.execute(
        sql`delete from public.organizational_units where id = ${id} returning id`,
      )
      if (result.rowCount === 0) {
        throw new AppError(404, 'not_found', 'Unidad no encontrada')
      }
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'organizational_unit',
        entityId: id,
        action: 'deleted',
      })
    })
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new AppError(409, 'in_use', 'La unidad está en uso')
    }
    throw error
  }
}
