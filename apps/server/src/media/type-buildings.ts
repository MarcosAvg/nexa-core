import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope, type Scope } from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'

export function buildingsInScope(scope: Scope, ids: string[]): boolean {
  if (scope.hasGlobalScope) return true
  const hasLocation = scope.locationNodeIds.size > 0
  const hasOrg = scope.organizationalUnitIds.size > 0
  if (!hasLocation && !hasOrg) return false
  if (!hasLocation) return true
  return ids.every((id) => scope.locationNodeIds.has(id))
}

export async function validateBuildings(
  db: Executor,
  actor: Actor,
  buildingIds: string[],
): Promise<string[]> {
  const unique = [...new Set(buildingIds)].sort()
  if (unique.length === 0) return []
  const rows = await db.execute(sql`
    select id from public.buildings where id in (
      select jsonb_array_elements_text(${JSON.stringify(unique)}::jsonb)::uuid
    )
  `)
  if (rows.rowCount !== unique.length) {
    throw new AppError(
      422,
      'invalid_building',
      'El edificio indicado no existe',
    )
  }
  const scope = await loadScope(db, actor)
  if (!buildingsInScope(scope, unique)) {
    throw new AppError(404, 'not_found', 'Edificio fuera de alcance')
  }
  return unique
}

export async function writeBuildings(
  tx: Executor,
  typeId: string,
  buildingIds: string[],
): Promise<void> {
  if (buildingIds.length === 0) {
    await tx.execute(
      sql`delete from public.media_type_buildings where media_type_id = ${typeId}`,
    )
    return
  }
  // Diff instead of delete-all so reference media type configurations that
  // depend on kept rows are not cascaded away.
  await tx.execute(sql`
    delete from public.media_type_buildings
    where media_type_id = ${typeId}
      and building_id not in (
        select jsonb_array_elements_text(${JSON.stringify(buildingIds)}::jsonb)::uuid
      )
  `)
  await tx.execute(sql`
    insert into public.media_type_buildings (media_type_id, building_id)
    select ${typeId}, jsonb_array_elements_text(${JSON.stringify(buildingIds)}::jsonb)::uuid
    on conflict (media_type_id, building_id) do nothing
  `)
}
