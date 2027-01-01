import { sql } from 'drizzle-orm'

import type { Scope } from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import {
  classifyProvisionalAccessStatus,
  type MediaStatusCandidate,
} from './status.js'
import type { ProvisionalAccessStatus } from './schemas.js'

type CandidateRow = {
  status: string
  requires_programming: boolean
  programmed_at: Date | string | null
}

export function entryInScope(
  scope: Scope,
  buildingId: string,
  organizationalUnitId: string,
): boolean {
  if (scope.hasGlobalScope) return true
  const hasLocation = scope.locationNodeIds.size > 0
  const hasOrg = scope.organizationalUnitIds.size > 0
  if (!hasLocation && !hasOrg) return false
  if (hasLocation && !scope.locationNodeIds.has(buildingId)) return false
  if (hasOrg && !scope.organizationalUnitIds.has(organizationalUnitId)) {
    return false
  }
  return true
}

async function referenceMediaTypeIds(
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

export async function requireReferenceMediaTypes(
  db: Executor,
  buildingId: string,
): Promise<string[]> {
  const ids = await referenceMediaTypeIds(db, buildingId)
  if (ids.length === 0) {
    throw new AppError(
      422,
      'building_without_reference_media',
      'El edificio no tiene medios de referencia configurados',
    )
  }
  return ids
}

export async function isReferenceMediaType(
  db: Executor,
  buildingId: string,
  mediaTypeId: string,
): Promise<boolean> {
  const result = await db.execute(sql`
    select 1
    from public.building_reference_media_types
    where building_id = ${buildingId} and media_type_id = ${mediaTypeId}
    limit 1
  `)
  return (result.rowCount ?? 0) > 0
}

async function statusCandidates(
  db: Executor,
  personId: string,
  buildingId: string,
): Promise<MediaStatusCandidate[]> {
  const result = await db.execute(sql`
    select am.status, mt.requires_programming, ma.programmed_at
    from public.media_assignments ma
    join public.access_media am on am.id = ma.media_id
    join public.media_types mt on mt.id = am.media_type_id
    join public.building_reference_media_types brmt
      on brmt.media_type_id = am.media_type_id
      and brmt.building_id = ${buildingId}
    where ma.person_id = ${personId}
      and ma.ended_at is null
  `)
  return (result.rows as CandidateRow[]).map((row) => ({
    status: row.status,
    requiresProgramming: row.requires_programming,
    programmed: row.programmed_at !== null,
  }))
}

export async function statusForPersonInBuilding(
  db: Executor,
  personId: string,
  buildingId: string,
): Promise<ProvisionalAccessStatus> {
  await requireReferenceMediaTypes(db, buildingId)
  const candidates = await statusCandidates(db, personId, buildingId)
  return classifyProvisionalAccessStatus(candidates)
}

export async function referenceBuildingsForMediaType(
  db: Executor,
  mediaTypeId: string,
): Promise<string[]> {
  const result = await db.execute(sql`
    select building_id
    from public.building_reference_media_types
    where media_type_id = ${mediaTypeId}
    order by building_id
  `)
  return (result.rows as { building_id: string }[]).map(
    (row) => row.building_id,
  )
}

export function mediaTypeReferencedInScope(
  scope: Scope,
  buildingIds: string[],
): boolean {
  if (scope.hasGlobalScope) return buildingIds.length > 0
  const hasLocation = scope.locationNodeIds.size > 0
  if (!hasLocation) return buildingIds.length > 0
  return buildingIds.some((id) => scope.locationNodeIds.has(id))
}
