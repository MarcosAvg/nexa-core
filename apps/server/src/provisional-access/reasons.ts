import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { isForeignKeyViolation, isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import type {
  ProvisionalReasonCreateInput,
  ProvisionalReasonUpdateInput,
} from './schemas.js'

export type ProvisionalReasonDto = {
  id: string
  name: string
  sortOrder: number | null
  isActive: boolean
}

type ReasonRow = {
  id: string
  name: string
  sort_order: number | null
  is_active: boolean
}

function toReasonDto(row: ReasonRow): ProvisionalReasonDto {
  return {
    id: row.id,
    name: row.name,
    sortOrder: row.sort_order,
    isActive: row.is_active,
  }
}

const SELECT = sql`
  select id, name, sort_order, is_active
  from public.provisional_access_reasons
`

export async function listProvisionalReasons(
  db: Executor,
): Promise<ProvisionalReasonDto[]> {
  const result = await db.execute(
    sql`${SELECT} order by sort_order nulls last, name, id`,
  )
  return (result.rows as ReasonRow[]).map(toReasonDto)
}

async function loadReason(db: Executor, id: string): Promise<ReasonRow> {
  const result = await db.execute(sql`${SELECT} where id = ${id} limit 1`)
  const row = result.rows[0] as ReasonRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Motivo no encontrado')
  return row
}

function translateReasonError(error: unknown): never {
  if (error instanceof AppError) throw error
  if (isUniqueViolation(error)) {
    throw new AppError(409, 'name_taken', 'Ya existe un motivo con ese nombre')
  }
  if (isForeignKeyViolation(error)) {
    throw new AppError(409, 'in_use', 'El motivo está en uso')
  }
  throw error
}

export async function createProvisionalReason(
  db: Database,
  actor: Actor,
  input: ProvisionalReasonCreateInput,
): Promise<ProvisionalReasonDto> {
  try {
    return await db.transaction(async (tx) => {
      const created = await tx.execute(sql`
        insert into public.provisional_access_reasons (name, sort_order, is_active)
        values (${input.name}, ${input.sortOrder ?? null}, ${input.isActive})
        returning id, name, sort_order, is_active
      `)
      const row = created.rows[0] as ReasonRow
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'provisional_access_reason',
        entityId: row.id,
        action: 'created',
        data: input,
      })
      return toReasonDto(row)
    })
  } catch (error) {
    translateReasonError(error)
  }
}

export async function updateProvisionalReason(
  db: Database,
  actor: Actor,
  id: string,
  input: ProvisionalReasonUpdateInput,
): Promise<ProvisionalReasonDto> {
  try {
    return await db.transaction(async (tx) => {
      const current = await loadReason(tx, id)
      const updated = await tx.execute(sql`
        update public.provisional_access_reasons
        set
          name = ${input.name ?? current.name},
          sort_order = ${input.sortOrder === undefined ? current.sort_order : input.sortOrder},
          is_active = ${input.isActive ?? current.is_active}
        where id = ${id}
        returning id, name, sort_order, is_active
      `)
      const row = updated.rows[0] as ReasonRow
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'provisional_access_reason',
        entityId: id,
        action: 'updated',
        data: input,
      })
      return toReasonDto(row)
    })
  } catch (error) {
    translateReasonError(error)
  }
}

export async function deleteProvisionalReason(
  db: Database,
  actor: Actor,
  id: string,
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await loadReason(tx, id)
      await tx.execute(
        sql`delete from public.provisional_access_reasons where id = ${id}`,
      )
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'provisional_access_reason',
        entityId: id,
        action: 'deleted',
      })
    })
  } catch (error) {
    translateReasonError(error)
  }
}

export async function requireActiveReason(
  db: Executor,
  id: string,
): Promise<ProvisionalReasonDto> {
  const row = await loadReason(db, id)
  if (!row.is_active) {
    throw new AppError(422, 'reason_inactive', 'El motivo no está activo')
  }
  return toReasonDto(row)
}
