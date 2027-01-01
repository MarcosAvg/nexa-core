import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import type { FileStore } from '../files/store.js'
import { AppError } from '../http/errors.js'
import { getTemplate, type TemplateDto } from './templates.js'

type BackgroundImage = { buffer: Buffer; extension: 'png' | 'jpg' }

function decodeBackgroundImage(value: string): BackgroundImage {
  const buffer = Buffer.from(value, 'base64')
  const isPng =
    buffer.length > 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  if (isPng) return { buffer, extension: 'png' }
  const isJpeg =
    buffer.length > 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  if (isJpeg) return { buffer, extension: 'jpg' }
  throw new AppError(
    422,
    'invalid_background',
    'El fondo debe ser una imagen PNG o JPG válida',
  )
}

async function backgroundPath(
  db: Executor,
  id: string,
): Promise<string | null> {
  const result = await db.execute(sql`
    select background_file_path from public.document_templates
    where id = ${id} limit 1
  `)
  const row = result.rows[0] as
    { background_file_path: string | null } | undefined
  if (!row) throw new AppError(404, 'not_found', 'Plantilla no encontrada')
  return row.background_file_path
}

export async function loadTemplateBackground(
  db: Database,
  id: string,
  files: FileStore,
): Promise<{ buffer: Buffer; extension: string }> {
  const path = await backgroundPath(db, id)
  if (!path) throw new AppError(404, 'not_found', 'Plantilla sin fondo')
  const extension = path.toLowerCase().endsWith('.jpg') ? 'jpg' : 'png'
  return { buffer: await files.get(path), extension }
}

type UpdateBackgroundInput = {
  db: Database
  files: FileStore
  actor: Actor
  id: string
  imageBase64: string
}

export async function updateTemplateBackground({
  db,
  files,
  actor,
  id,
  imageBase64,
}: UpdateBackgroundInput): Promise<TemplateDto> {
  const image = decodeBackgroundImage(imageBase64)
  const stored = await files.put(
    'template-backgrounds',
    image.buffer,
    image.extension,
  )
  let previousPath: string | null = null
  try {
    await db.transaction(async (tx) => {
      previousPath = await backgroundPath(tx, id)
      await tx.execute(sql`
        update public.document_templates
        set background_file_path = ${stored.path}
        where id = ${id}
      `)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'document_template',
        entityId: id,
        action: 'background_updated',
        data: { backgroundChanged: true },
      })
    })
  } catch (error) {
    await files.remove(stored.path)
    throw error
  }
  if (previousPath) await files.remove(previousPath)
  return getTemplate(db, id)
}

export async function clearTemplateBackground(
  db: Database,
  files: FileStore,
  actor: Actor,
  id: string,
): Promise<TemplateDto> {
  let previousPath: string | null = null
  await db.transaction(async (tx) => {
    previousPath = await backgroundPath(tx, id)
    await tx.execute(sql`
      update public.document_templates
      set background_file_path = null
      where id = ${id}
    `)
    await recordAudit(tx, {
      actorId: actor.id,
      entityType: 'document_template',
      entityId: id,
      action: 'background_removed',
      data: { backgroundChanged: true },
    })
  })
  if (previousPath) await files.remove(previousPath)
  return getTemplate(db, id)
}
