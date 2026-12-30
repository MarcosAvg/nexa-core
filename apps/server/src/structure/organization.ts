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
import { reorderGroup, type ReorderInput } from '../ordering.js'
import type { OrgUnitCreateInput, OrgUnitUpdateInput } from './schemas.js'

export type OrgUnitDto = {
  id: string
  parentId: string | null
  name: string
  sortOrder: number | null
  isActive: boolean
}

type UnitRow = {
  id: string
  parent_id: string | null
  name: string
  sort_order: number | null
  is_active: boolean
}

const UNIT_SELECT = sql`
  select id, parent_id, name, sort_order, is_active
  from public.organizational_units
`

function toUnitDto(row: UnitRow): OrgUnitDto {
  return {
    id: row.id,
    parentId: row.parent_id,
    name: row.name,
    sortOrder: row.sort_order,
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
    ${UNIT_SELECT} where ${where} order by sort_order nulls last, name, id
  `)
  return (result.rows as UnitRow[]).map(toUnitDto)
}

async function loadUnit(db: Executor, id: string): Promise<UnitRow> {
  const result = await db.execute(sql`${UNIT_SELECT} where id = ${id} limit 1`)
  const row = result.rows[0] as UnitRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Unidad no encontrada')
  return row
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
        insert into public.organizational_units (parent_id, name)
        values (${parentId}, ${input.name}) returning id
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
      const parentId =
        input.parentId === undefined ? current.parent_id : input.parentId
      const parentChanged = parentId !== current.parent_id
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
          parent_id = ${parentId},
          name = ${input.name ?? current.name},
          sort_order = case when ${parentChanged} then null else sort_order end,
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

export async function reorderOrgUnits(
  db: Database,
  actor: Actor,
  input: ReorderInput,
): Promise<void> {
  const scope = await loadScope(db, actor)
  await db.transaction(async (tx) => {
    const first = await loadUnit(tx, input.ids[0] ?? '')
    if (!first.parent_id && !scope.hasGlobalScope) {
      throw new AppError(403, 'forbidden', 'La unidad está fuera de tu alcance')
    }
    if (first.parent_id && !matchesOrganizationalUnit(scope, first.parent_id)) {
      throw new AppError(403, 'forbidden', 'La unidad está fuera de tu alcance')
    }
    for (const id of input.ids) {
      if (!matchesOrganizationalUnit(scope, id)) {
        throw new AppError(404, 'not_found', 'Unidad no encontrada')
      }
    }
    await reorderGroup(tx, {
      table: 'organizational_units',
      ids: input.ids,
      group: { column: 'parent_id', value: first.parent_id },
      entityType: 'organizational_unit',
      actorId: actor.id,
    })
  })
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
