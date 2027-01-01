import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'
import { isForeignKeyViolation, isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'

export async function referenceMediaTypeIdsForBuilding(
  db: Executor,
  buildingId: string,
): Promise<string[]> {
  const result = await db.execute(sql`
    select media_type_id
    from public.building_reference_media_types
    where building_id = ${buildingId}
    order by media_type_id
  `)
  return (result.rows as { media_type_id: string }[]).map(
    (row) => row.media_type_id,
  )
}

export async function validateReferenceMediaTypes(
  db: Executor,
  buildingId: string,
  mediaTypeIds: string[],
): Promise<string[]> {
  const unique = [...new Set(mediaTypeIds)].sort()
  if (unique.length === 0) return []
  const result = await db.execute(sql`
    select media_type_id
    from public.media_type_buildings
    where building_id = ${buildingId}
      and media_type_id in (
        select jsonb_array_elements_text(${JSON.stringify(unique)}::jsonb)::uuid
      )
  `)
  if ((result.rowCount ?? 0) !== unique.length) {
    throw new AppError(
      422,
      'invalid_reference_media',
      'Los medios de referencia deben aplicar al edificio',
    )
  }
  return unique
}

export async function writeReferenceMediaTypes(
  tx: Executor,
  buildingId: string,
  mediaTypeIds: string[],
): Promise<void> {
  await tx.execute(
    sql`delete from public.building_reference_media_types where building_id = ${buildingId}`,
  )
  if (mediaTypeIds.length === 0) return
  await tx.execute(sql`
    insert into public.building_reference_media_types (building_id, media_type_id)
    select ${buildingId}, jsonb_array_elements_text(${JSON.stringify(mediaTypeIds)}::jsonb)::uuid
  `)
}

export function translateBuildingWriteError(error: unknown): never {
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
