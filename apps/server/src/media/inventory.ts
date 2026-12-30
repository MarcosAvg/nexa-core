import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  mediaInScope,
  mediaTypeInScope,
  type MediaAssigneeScope,
  type Scope,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp } from '../http/time.js'
import type { MediaCreateInput, MediaUpdateInput } from './schemas.js'
import { optionalText } from './sql.js'

export type MediaDto = {
  id: string
  mediaTypeId: string
  mediaTypeName: string
  mediaTypeColor: string
  identifier: string | null
  status: string
  typeBuildingIds: string[]
  hasFloors: boolean
  requiresProgramming: boolean
  requiresResponsiva: boolean
  requiresIdentifier: boolean
  assignedPersonId: string | null
  assignedPersonName: string | null
  createdAt: string
  updatedAt: string
}

export type MediaRow = {
  id: string
  media_type_id: string
  media_type_name: string
  media_type_color: string
  identifier: string | null
  status: string
  type_buildings: string[] | null
  has_floors: boolean
  requires_programming: boolean
  requires_responsiva: boolean
  requires_identifier: boolean
  assigned_person_id: string | null
  assigned_person_name: string | null
  assigned_person_building_id: string | null
  assigned_person_organizational_unit_id: string | null
  created_at: Date
  updated_at: Date
}

export const MEDIA_SELECT = sql`
  select
    m.id, m.media_type_id, t.name as media_type_name,
    t.color as media_type_color, m.identifier,
    m.status,
    coalesce((
      select array_agg(b.building_id order by b.building_id)
      from public.media_type_buildings b
      where b.media_type_id = m.media_type_id
    ), '{}') as type_buildings,
    t.has_floors, t.requires_programming, t.requires_responsiva,
    t.requires_identifier,
    p.id as assigned_person_id,
    p.first_name || ' ' || p.last_name as assigned_person_name,
    p.building_id as assigned_person_building_id,
    p.organizational_unit_id as assigned_person_organizational_unit_id,
    m.created_at, m.updated_at
  from public.access_media m
  join public.media_types t on t.id = m.media_type_id
  left join lateral (
    select person.id, person.first_name, person.last_name,
      person.building_id, person.organizational_unit_id
    from public.media_assignments ma
    join public.personnel person on person.id = ma.person_id
    where ma.media_id = m.id and ma.ended_at is null
    order by ma.assigned_at desc, ma.id desc
    limit 1
  ) p on true
`

export function mediaAssigneeScope(
  row: Pick<
    MediaRow,
    'assigned_person_building_id' | 'assigned_person_organizational_unit_id'
  >,
): MediaAssigneeScope | null {
  if (
    !row.assigned_person_building_id ||
    !row.assigned_person_organizational_unit_id
  ) {
    return null
  }
  return {
    buildingId: row.assigned_person_building_id,
    organizationalUnitId: row.assigned_person_organizational_unit_id,
  }
}

export function toMediaDto(row: MediaRow): MediaDto {
  return {
    id: row.id,
    mediaTypeId: row.media_type_id,
    mediaTypeName: row.media_type_name,
    mediaTypeColor: row.media_type_color,
    identifier: row.identifier,
    status: row.status,
    typeBuildingIds: row.type_buildings ?? [],
    hasFloors: row.has_floors,
    requiresProgramming: row.requires_programming,
    requiresResponsiva: row.requires_responsiva,
    requiresIdentifier: row.requires_identifier,
    assignedPersonId: row.assigned_person_id,
    assignedPersonName: row.assigned_person_name,
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
  }
}

export async function loadMediaRow(
  db: Executor,
  id: string,
): Promise<MediaRow> {
  const result = await db.execute(
    sql`${MEDIA_SELECT} where m.id = ${id} limit 1`,
  )
  const row = result.rows[0] as MediaRow | undefined
  if (!row) throw new AppError(404, 'not_found', 'Medio no encontrado')
  return row
}

type MediaTypeData = {
  buildingIds: string[]
  requiresIdentifier: boolean
}

export async function requireMediaType(
  db: Executor,
  scope: Scope,
  id: string,
): Promise<MediaTypeData> {
  const result = await db.execute(sql`
    select mt.id, mt.requires_identifier,
      coalesce((
        select array_agg(building_id order by building_id)
        from public.media_type_buildings where media_type_id = mt.id
      ), '{}') as buildings
    from public.media_types mt where mt.id = ${id} limit 1
  `)
  const row = result.rows[0] as
    | { id: string; requires_identifier: boolean; buildings: string[] | null }
    | undefined
  if (!row) {
    throw new AppError(422, 'invalid_media_type', 'El tipo de medio no existe')
  }
  const buildings = row.buildings ?? []
  if (!mediaTypeInScope(scope, buildings)) {
    throw new AppError(404, 'not_found', 'Tipo de medio fuera de alcance')
  }
  return { buildingIds: buildings, requiresIdentifier: row.requires_identifier }
}

export function validateIdentifier(
  requiresIdentifier: boolean,
  identifier: string | null | undefined,
): void {
  if (requiresIdentifier && !identifier) {
    throw new AppError(
      422,
      'identifier_required',
      'El tipo de medio requiere folio o identificador',
    )
  }
}

export async function getMedia(
  db: Database,
  actor: Actor,
  id: string,
): Promise<MediaDto> {
  const scope = await loadScope(db, actor)
  const row = await loadMediaRow(db, id)
  if (!mediaInScope(scope, row.type_buildings ?? [], mediaAssigneeScope(row))) {
    throw new AppError(404, 'not_found', 'Medio no encontrado')
  }
  return toMediaDto(row)
}

export async function createMedia(
  db: Database,
  actor: Actor,
  input: MediaCreateInput,
): Promise<MediaDto> {
  const scope = await loadScope(db, actor)
  try {
    return await db.transaction(async (tx) => {
      const type = await requireMediaType(tx, scope, input.mediaTypeId)
      validateIdentifier(type.requiresIdentifier, input.identifier)
      const result = await tx.execute(sql`
        insert into public.access_media (media_type_id, identifier)
        values (${input.mediaTypeId}, ${input.identifier ?? null})
        returning id
      `)
      const id = (result.rows[0] as { id: string }).id
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'access_media',
        entityId: id,
        action: 'created',
        data: input,
      })
      return toMediaDto(await loadMediaRow(tx, id))
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'identifier_taken',
        'Ya existe un medio con ese folio en este tipo',
      )
    }
    throw error
  }
}

export async function updateMedia(
  db: Database,
  actor: Actor,
  id: string,
  input: MediaUpdateInput,
): Promise<MediaDto> {
  const scope = await loadScope(db, actor)
  try {
    return await db.transaction(async (tx) => {
      const current = await loadMediaRow(tx, id)
      if (
        !mediaInScope(
          scope,
          current.type_buildings ?? [],
          mediaAssigneeScope(current),
        )
      ) {
        throw new AppError(404, 'not_found', 'Medio no encontrado')
      }
      const type = input.mediaTypeId
        ? await requireMediaType(tx, scope, input.mediaTypeId)
        : {
            buildingIds: current.type_buildings ?? [],
            requiresIdentifier: current.requires_identifier,
          }
      const nextIdentifier =
        input.identifier === undefined ? current.identifier : input.identifier
      validateIdentifier(type.requiresIdentifier, nextIdentifier)
      await tx.execute(sql`
        update public.access_media set
          media_type_id = ${input.mediaTypeId ?? current.media_type_id},
          identifier = ${optionalText(input.identifier, sql`identifier`)}
        where id = ${id}
      `)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'access_media',
        entityId: id,
        action: 'updated',
        data: input,
      })
      return toMediaDto(await loadMediaRow(tx, id))
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'identifier_taken',
        'Ya existe un medio con ese folio en este tipo',
      )
    }
    throw error
  }
}
