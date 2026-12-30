import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import { loadScope } from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { isForeignKeyViolation, isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import { reorderGroup, type ReorderInput } from '../ordering.js'
import {
  requireScopedBuilding,
  type FloorDto,
  type SpecialAccessDto,
} from './buildings.js'
import type {
  FloorInput,
  FloorUpdateInput,
  SpecialAccessInput,
  SpecialAccessUpdateInput,
} from './schemas.js'

type FloorModel = 'floors' | 'special_accesses'

type ChildRow = {
  id: string
  building_id: string
  name: string
  sort_order: number | null
  is_active: boolean
}

function toChild(row: ChildRow): FloorDto {
  return {
    id: row.id,
    buildingId: row.building_id,
    name: row.name,
    sortOrder: row.sort_order,
    isActive: row.is_active,
  }
}

function translateError(error: unknown): never {
  if (error instanceof AppError) throw error
  if (isUniqueViolation(error)) {
    throw new AppError(
      409,
      'name_taken',
      'Ya existe un registro con ese nombre',
    )
  }
  if (isForeignKeyViolation(error)) {
    throw new AppError(409, 'in_use', 'El registro está en uso')
  }
  throw error
}

async function loadChild(
  db: Executor,
  table: FloorModel,
  id: string,
): Promise<ChildRow> {
  const result = await db.execute(sql`
    select id, building_id, name, sort_order, is_active
    from public.${sql.raw(table)} where id = ${id} limit 1
  `)
  const row = result.rows[0] as ChildRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Registro no encontrado')
  return row
}

export async function createFloor(
  db: Database,
  actor: Actor,
  input: FloorInput,
): Promise<FloorDto> {
  return createChild(db, actor, 'floors', input)
}

export async function createSpecialAccess(
  db: Database,
  actor: Actor,
  input: SpecialAccessInput,
): Promise<SpecialAccessDto> {
  return createChild(db, actor, 'special_accesses', input)
}

async function createChild(
  db: Database,
  actor: Actor,
  table: FloorModel,
  input: FloorInput | SpecialAccessInput,
): Promise<FloorDto> {
  const scope = await loadScope(db, actor)
  try {
    return await db.transaction(async (tx) => {
      await requireScopedBuilding(tx, scope, input.buildingId)
      const result = await tx.execute(sql`
        insert into public.${sql.raw(table)} (
          building_id, name, sort_order, is_active
        ) values (
          ${input.buildingId}, ${input.name},
          ${input.sortOrder ?? null}, ${input.isActive}
        ) returning id
      `)
      const id = (result.rows[0] as { id: string }).id
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: table === 'floors' ? 'floor' : 'special_access',
        entityId: id,
        action: 'created',
        data: input,
      })
      return toChild(await loadChild(tx, table, id))
    })
  } catch (error) {
    translateError(error)
  }
}

type UpdateInput = {
  db: Database
  actor: Actor
  table: FloorModel
  id: string
  input: FloorUpdateInput | SpecialAccessUpdateInput
}

async function updateChild(config: UpdateInput): Promise<FloorDto> {
  const { db, actor, table, id, input } = config
  const scope = await loadScope(db, actor)
  try {
    return await db.transaction(async (tx) => {
      const current = await loadChild(tx, table, id)
      await requireScopedBuilding(tx, scope, current.building_id)
      const buildingId = input.buildingId ?? current.building_id
      const buildingChanged = buildingId !== current.building_id
      await requireScopedBuilding(tx, scope, buildingId)
      const sortOrder = buildingChanged
        ? null
        : input.sortOrder === undefined
          ? current.sort_order
          : input.sortOrder
      await tx.execute(sql`
        update public.${sql.raw(table)} set
          building_id = ${buildingId},
          name = ${input.name ?? current.name},
          sort_order = ${sortOrder},
          is_active = ${input.isActive ?? current.is_active}
        where id = ${id}
      `)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: table === 'floors' ? 'floor' : 'special_access',
        entityId: id,
        action: 'updated',
        data: input,
      })
      return toChild(await loadChild(tx, table, id))
    })
  } catch (error) {
    translateError(error)
  }
}

export function updateFloor(
  db: Database,
  actor: Actor,
  id: string,
  input: FloorUpdateInput,
): Promise<FloorDto> {
  return updateChild({ db, actor, table: 'floors', id, input })
}

export function updateSpecialAccess(
  db: Database,
  actor: Actor,
  id: string,
  input: SpecialAccessUpdateInput,
): Promise<SpecialAccessDto> {
  return updateChild({ db, actor, table: 'special_accesses', id, input })
}

async function deleteChild(
  db: Database,
  actor: Actor,
  table: FloorModel,
  id: string,
): Promise<void> {
  const scope = await loadScope(db, actor)
  await db.transaction(async (tx) => {
    const current = await loadChild(tx, table, id)
    await requireScopedBuilding(tx, scope, current.building_id)
    try {
      await tx.execute(
        sql`delete from public.${sql.raw(table)} where id = ${id}`,
      )
    } catch (error) {
      translateError(error)
    }
    await recordAudit(tx, {
      actorId: actor.id,
      entityType: table === 'floors' ? 'floor' : 'special_access',
      entityId: id,
      action: 'deleted',
    })
  })
}

async function reorderChildren(
  db: Database,
  actor: Actor,
  table: FloorModel,
  input: ReorderInput,
): Promise<void> {
  const scope = await loadScope(db, actor)
  try {
    await db.transaction(async (tx) => {
      const first = await loadChild(tx, table, input.ids[0] ?? '')
      await requireScopedBuilding(tx, scope, first.building_id)
      await reorderGroup(tx, {
        table,
        ids: input.ids,
        group: { column: 'building_id', value: first.building_id },
        entityType: table === 'floors' ? 'floor' : 'special_access',
        actorId: actor.id,
      })
    })
  } catch (error) {
    translateError(error)
  }
}

export function reorderFloors(db: Database, actor: Actor, input: ReorderInput) {
  return reorderChildren(db, actor, 'floors', input)
}

export function reorderSpecialAccesses(
  db: Database,
  actor: Actor,
  input: ReorderInput,
) {
  return reorderChildren(db, actor, 'special_accesses', input)
}

export function deleteFloor(db: Database, actor: Actor, id: string) {
  return deleteChild(db, actor, 'floors', id)
}

export function deleteSpecialAccess(db: Database, actor: Actor, id: string) {
  return deleteChild(db, actor, 'special_accesses', id)
}
