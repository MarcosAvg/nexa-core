import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import {
  isForeignKeyViolation,
  isUniqueViolation,
  violatedConstraint,
} from '../db/errors.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp } from '../http/time.js'
import { reorderGroup, type ReorderInput } from '../ordering.js'
import type { TemplateCreateInput, TemplateUpdateInput } from './schemas.js'

export type TemplateDto = {
  id: string
  name: string
  content: string
  version: number
  sortOrder: number | null
  mediaTypeId: string | null
  isActive: boolean
  hasBackground: boolean
  createdAt: string
  updatedAt: string
}

type TemplateRow = {
  id: string
  name: string
  content: string
  version: number
  sort_order: number | null
  media_type_id: string | null
  is_active: boolean
  has_background: boolean
  created_at: Date
  updated_at: Date
}

const SELECT = sql`
  select id, name, content, version, sort_order, media_type_id, is_active,
    (background_file_path is not null) as has_background,
    created_at, updated_at
  from public.document_templates
`

function toDto(row: TemplateRow): TemplateDto {
  return {
    id: row.id,
    name: row.name,
    content: row.content,
    version: row.version,
    sortOrder: row.sort_order,
    mediaTypeId: row.media_type_id,
    isActive: row.is_active,
    hasBackground: row.has_background,
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
  }
}

export async function listTemplates(db: Database): Promise<TemplateDto[]> {
  const result = await db.execute(
    sql`${SELECT} order by sort_order nulls last, name, id`,
  )
  return (result.rows as TemplateRow[]).map(toDto)
}

export async function getTemplate(
  db: Executor,
  id: string,
): Promise<TemplateDto> {
  const result = await db.execute(sql`${SELECT} where id = ${id} limit 1`)
  const row = result.rows[0] as TemplateRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Plantilla no encontrada')
  return toDto(row)
}

function templateSaveError(error: unknown): unknown {
  if (isUniqueViolation(error)) {
    if (violatedConstraint(error) === 'document_templates_media_type_key') {
      return new AppError(
        409,
        'media_type_taken',
        'Ese tipo de medio ya tiene una plantilla',
      )
    }
    return new AppError(
      409,
      'name_taken',
      'Ya existe una plantilla con ese nombre',
    )
  }
  if (isForeignKeyViolation(error)) {
    return new AppError(422, 'invalid_media_type', 'El tipo de medio no existe')
  }
  return error
}

export async function createTemplate(
  db: Database,
  actor: Actor,
  input: TemplateCreateInput,
): Promise<TemplateDto> {
  try {
    return await db.transaction(async (tx) => {
      const result = await tx.execute(sql`
        insert into public.document_templates (name, content, media_type_id)
        values (${input.name}, ${input.content}, ${input.mediaTypeId ?? null})
        returning id
      `)
      const id = (result.rows[0] as { id: string }).id
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'document_template',
        entityId: id,
        action: 'created',
        data: { name: input.name, mediaTypeId: input.mediaTypeId ?? null },
      })
      return getTemplate(tx, id)
    })
  } catch (error) {
    throw templateSaveError(error)
  }
}

export async function updateTemplate(
  db: Database,
  actor: Actor,
  id: string,
  input: TemplateUpdateInput,
): Promise<TemplateDto> {
  try {
    return await db.transaction(async (tx) => {
      const result = await tx.execute(sql`
        update public.document_templates
        set
          name = coalesce(${input.name ?? null}::text, name),
          content = coalesce(${input.content ?? null}::text, content),
          media_type_id = case
            when ${input.mediaTypeId !== undefined}
            then ${input.mediaTypeId ?? null}::uuid
            else media_type_id
          end,
          version = version + case when ${input.content !== undefined} then 1 else 0 end,
          is_active = coalesce(${input.isActive ?? null}::boolean, is_active)
        where id = ${id}
        returning id
      `)
      if (result.rowCount === 0) {
        throw new AppError(404, 'not_found', 'Plantilla no encontrada')
      }
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'document_template',
        entityId: id,
        action: 'updated',
        data: {
          name: input.name,
          mediaTypeId: input.mediaTypeId,
          isActive: input.isActive,
          contentChanged: input.content !== undefined,
        },
      })
      return getTemplate(tx, id)
    })
  } catch (error) {
    throw templateSaveError(error)
  }
}

export async function reorderTemplates(
  db: Database,
  actor: Actor,
  input: ReorderInput,
): Promise<void> {
  await db.transaction(async (tx) => {
    await reorderGroup(tx, {
      table: 'document_templates',
      ids: input.ids,
      entityType: 'document_template',
      actorId: actor.id,
    })
  })
}

export async function deleteTemplate(
  db: Database,
  actor: Actor,
  id: string,
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const result = await tx.execute(
        sql`delete from public.document_templates where id = ${id} returning id`,
      )
      if (result.rowCount === 0) {
        throw new AppError(404, 'not_found', 'Plantilla no encontrada')
      }
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'document_template',
        entityId: id,
        action: 'deleted',
      })
    })
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new AppError(409, 'in_use', 'La plantilla está en uso')
    }
    throw error
  }
}
