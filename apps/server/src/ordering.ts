import { sql } from 'drizzle-orm'
import { z } from 'zod'

import { recordAudit } from './audit/record.js'
import type { Executor } from './db/client.js'
import { AppError } from './http/errors.js'

export const reorderSchema = z.object({
  ids: z
    .array(z.string().uuid())
    .min(1)
    .max(500)
    .refine((ids) => new Set(ids).size === ids.length, 'IDs duplicados'),
})

export type ReorderInput = z.infer<typeof reorderSchema>

type ReorderGroup = {
  table: string
  ids: string[]
  group?: { column: string; value: string | null }
  entityType: string
  actorId: string
}

export async function reorderGroup(
  tx: Executor,
  { table, ids, group, entityType, actorId }: ReorderGroup,
): Promise<void> {
  const groupFilter = group
    ? group.value === null
      ? sql`${sql.raw(group.column)} is null`
      : sql`${sql.raw(group.column)} = ${group.value}`
    : sql`true`
  const existing = await tx.execute(sql`
    select id from public.${sql.raw(table)} where ${groupFilter}
  `)
  const currentIds = (existing.rows as { id: string }[]).map((row) => row.id)
  const requested = new Set(ids)
  if (
    currentIds.length !== ids.length ||
    currentIds.some((id) => !requested.has(id))
  ) {
    throw new AppError(
      422,
      'invalid_order',
      'El orden ya cambió; actualiza la lista',
    )
  }
  await tx.execute(sql`
    update public.${sql.raw(table)} target
    set sort_order = ordered.position
    from (
      select value::uuid as id, ordinality as position
      from jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)
        with ordinality as entry(value, ordinality)
    ) ordered
    where target.id = ordered.id
  `)
  for (const [index, id] of ids.entries()) {
    await recordAudit(tx, {
      actorId,
      entityType,
      entityId: id,
      action: 'reordered',
      data: { sortOrder: index },
    })
  }
}
