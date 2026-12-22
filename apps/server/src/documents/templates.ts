import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { isForeignKeyViolation, isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp } from '../http/time.js'
import type { TemplateCreateInput, TemplateUpdateInput } from './schemas.js'

export type TemplateDto = {
  id: string
  name: string
  content: string
  version: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

type TemplateRow = {
  id: string
  name: string
  content: string
  version: number
  is_active: boolean
  created_at: Date
  updated_at: Date
}

const SELECT = sql`
  select id, name, content, version, is_active, created_at, updated_at
  from public.document_templates
`

function toDto(row: TemplateRow): TemplateDto {
  return {
    id: row.id,
    name: row.name,
    content: row.content,
    version: row.version,
    isActive: row.is_active,
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
  }
}

export async function listTemplates(db: Database): Promise<TemplateDto[]> {
  const result = await db.execute(sql`${SELECT} order by name`)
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

export async function createTemplate(
  db: Database,
  actor: Actor,
  input: TemplateCreateInput,
): Promise<TemplateDto> {
  try {
    return await db.transaction(async (tx) => {
      const result = await tx.execute(sql`
        insert into public.document_templates (name, content)
        values (${input.name}, ${input.content}) returning id
      `)
      const id = (result.rows[0] as { id: string }).id
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'document_template',
        entityId: id,
        action: 'created',
        data: { name: input.name },
      })
      return getTemplate(tx, id)
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'name_taken',
        'Ya existe una plantilla con ese nombre',
      )
    }
    throw error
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
          isActive: input.isActive,
          contentChanged: input.content !== undefined,
        },
      })
      return getTemplate(tx, id)
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'name_taken',
        'Ya existe una plantilla con ese nombre',
      )
    }
    throw error
  }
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
