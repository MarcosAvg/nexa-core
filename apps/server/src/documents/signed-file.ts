import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  mediaInScope,
  personnelInScope,
} from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import type { FileStore } from '../files/store.js'
import { AppError } from '../http/errors.js'
import { buildResponsivaFileName } from './filename.js'

type SignedFileRow = {
  id: string
  kind: string
  file_path: string | null
  access_media_id: string
  person_id: string
  building_id: string
  base_floor_id: string
  organizational_unit_id: string
  type_buildings: string[] | null
  first_name: string
  last_name: string
  organizational_unit_name: string
  media_identifier: string | null
  media_type_name: string
}

export async function getSignedDocumentFile(
  db: Database,
  files: FileStore,
  actor: Actor,
  id: string,
): Promise<{ buffer: Buffer; fileName: string }> {
  const result = await db.execute(sql`
    select sd.id, sd.kind, sd.file_path, sd.access_media_id, sd.person_id,
      p.building_id, p.base_floor_id, p.organizational_unit_id,
      p.first_name, p.last_name,
      ou.name as organizational_unit_name,
      am.identifier as media_identifier,
      mt.name as media_type_name,
      (
        select array_agg(a.building_id)
        from public.media_type_buildings a
        where a.media_type_id = am.media_type_id
      ) as type_buildings
    from public.signed_documents sd
    join public.personnel p on p.id = sd.person_id
    join public.organizational_units ou on ou.id = p.organizational_unit_id
    join public.access_media am on am.id = sd.access_media_id
    join public.media_types mt on mt.id = am.media_type_id
    where sd.id = ${id}
    limit 1
  `)
  const row = result.rows[0] as SignedFileRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Documento no encontrado')
  const scope = await loadScope(db, actor)
  const inScope =
    mediaInScope(scope, row.type_buildings ?? [], {
      buildingId: row.building_id,
      organizationalUnitId: row.organizational_unit_id,
    }) ||
    personnelInScope(scope, {
      buildingId: row.building_id,
      baseFloorId: row.base_floor_id,
      organizationalUnitId: row.organizational_unit_id,
    })
  if (!inScope) throw new AppError(404, 'not_found', 'Documento no encontrado')
  if (row.kind === 'legacy' || !row.file_path) {
    throw new AppError(
      409,
      'legacy_without_file',
      'La entrega histórica no tiene archivo descargable',
    )
  }
  return {
    buffer: await files.get(row.file_path),
    fileName: buildResponsivaFileName({
      mediaTypeName: row.media_type_name,
      lastName: row.last_name,
      firstName: row.first_name,
      organizationalUnitName: row.organizational_unit_name,
      mediaIdentifier: row.media_identifier,
    }),
  }
}
