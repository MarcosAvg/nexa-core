import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import { loadScope, mediaInScope, type Scope } from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import { toIsoTimestamp } from '../http/time.js'
import type { MediaCreateInput, MediaUpdateInput } from './schemas.js'
import { optionalText, writePermissionNodes } from './sql.js'

export type MediaDto = {
  id: string
  mediaTypeId: string
  mediaTypeName: string
  identifier: string | null
  status: string
  notes: string | null
  permissionNodeIds: string[]
  assignedPersonId: string | null
  assignedPersonName: string | null
  createdAt: string
  updatedAt: string
}

export type MediaRow = {
  id: string
  media_type_id: string
  media_type_name: string
  identifier: string | null
  status: string
  notes: string | null
  permission_nodes: string[] | null
  assigned_person_id: string | null
  assigned_person_name: string | null
  created_at: Date
  updated_at: Date
}

export const MEDIA_SELECT = sql`
  select
    m.id,
    m.media_type_id,
    t.name as media_type_name,
    m.identifier,
    m.status,
    m.notes,
    coalesce((
      select array_agg(p.location_node_id order by p.location_node_id)
      from public.media_access_permissions p
      where p.media_id = m.id
    ), '{}') as permission_nodes,
    a.person_id as assigned_person_id,
    a.person_name as assigned_person_name,
    m.created_at,
    m.updated_at
  from public.access_media m
  join public.media_types t on t.id = m.media_type_id
  left join lateral (
    select p.id as person_id,
      p.first_name || ' ' || p.last_name as person_name
    from public.media_assignments ma
    join public.personnel p on p.id = ma.person_id
    where ma.media_id = m.id and ma.ended_at is null
    order by ma.assigned_at desc, ma.id desc
    limit 1
  ) a on true
`

export function toMediaDto(row: MediaRow): MediaDto {
  return {
    id: row.id,
    mediaTypeId: row.media_type_id,
    mediaTypeName: row.media_type_name,
    identifier: row.identifier,
    status: row.status,
    notes: row.notes,
    permissionNodeIds: row.permission_nodes ?? [],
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

async function requireMediaType(db: Executor, id: string): Promise<void> {
  const result = await db.execute(
    sql`select id from public.media_types where id = ${id} limit 1`,
  )
  if (result.rowCount === 0) {
    throw new AppError(422, 'invalid_media_type', 'El tipo de medio no existe')
  }
}

async function validatePermissionNodes(
  db: Executor,
  scope: Scope,
  nodeIds: string[],
): Promise<string[]> {
  const unique = [...new Set(nodeIds)]
  const result = await db.execute(sql`
    select id, has_access_control
    from public.location_nodes
    where id in (
      select jsonb_array_elements_text(${JSON.stringify(unique)}::jsonb)::uuid
    )
  `)
  const rows = result.rows as { id: string; has_access_control: boolean }[]
  if (rows.length !== unique.length) {
    throw new AppError(
      422,
      'invalid_permission_node',
      'El nodo indicado no existe',
    )
  }
  if (rows.some((row) => !row.has_access_control)) {
    throw new AppError(
      422,
      'invalid_permission_node',
      'Solo los nodos con control de acceso reciben permisos',
    )
  }
  if (
    !scope.hasGlobalScope &&
    unique.some((id) => !scope.locationNodeIds.has(id))
  ) {
    throw new AppError(404, 'not_found', 'Nodo fuera de alcance')
  }
  return unique
}

export async function getMedia(
  db: Database,
  actor: Actor,
  id: string,
): Promise<MediaDto> {
  const scope = await loadScope(db, actor)
  const row = await loadMediaRow(db, id)
  if (!mediaInScope(scope, row.permission_nodes ?? [])) {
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
      await requireMediaType(tx, input.mediaTypeId)
      const nodes = await validatePermissionNodes(
        tx,
        scope,
        input.permissionNodeIds,
      )
      const result = await tx.execute(sql`
        insert into public.access_media (media_type_id, identifier, notes)
        values (${input.mediaTypeId}, ${input.identifier ?? null}, ${input.notes ?? null})
        returning id
      `)
      const id = (result.rows[0] as { id: string }).id
      await tx.execute(sql`
        insert into public.media_access_permissions (media_id, location_node_id)
        select ${id}, jsonb_array_elements_text(${JSON.stringify(nodes)}::jsonb)::uuid
      `)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'access_media',
        entityId: id,
        action: 'created',
        data: { ...input, permissionNodeIds: nodes },
      })
      return toMediaDto(await loadMediaRow(tx, id))
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'identifier_taken',
        'Ya existe un medio con ese folio',
      )
    }
    throw error
  }
}

async function updatePermissionsFor(
  tx: Executor,
  scope: Scope,
  current: MediaRow,
  nodeIds: string[] | undefined,
): Promise<string[] | null> {
  if (!nodeIds) return null
  const next = [...new Set(nodeIds)].sort()
  const existing = [...(current.permission_nodes ?? [])].sort()
  const isUnchanged =
    next.length === existing.length &&
    next.every((id, index) => id === existing[index])
  if (current.status === 'retired') {
    if (isUnchanged) return null
    throw new AppError(409, 'invalid_state', 'El medio está dado de baja')
  }
  if (isUnchanged) return null
  return validatePermissionNodes(tx, scope, next)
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
      if (!mediaInScope(scope, current.permission_nodes ?? [])) {
        throw new AppError(404, 'not_found', 'Medio no encontrado')
      }
      if (input.mediaTypeId) await requireMediaType(tx, input.mediaTypeId)
      const nodes = await updatePermissionsFor(
        tx,
        scope,
        current,
        input.permissionNodeIds,
      )
      await tx.execute(sql`
        update public.access_media
        set
          media_type_id = ${input.mediaTypeId ?? current.media_type_id},
          identifier = ${optionalText(input.identifier, sql`identifier`)},
          notes = ${optionalText(input.notes, sql`notes`)}
        where id = ${id}
      `)
      if (nodes) await writePermissionNodes(tx, id, nodes)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'access_media',
        entityId: id,
        action: 'updated',
        data: { ...input, ...(nodes ? { permissionNodeIds: nodes } : {}) },
      })
      if (nodes) {
        await recordAudit(tx, {
          actorId: actor.id,
          entityType: 'access_media',
          entityId: id,
          action: 'permissions_updated',
          data: { permissionNodeIds: nodes },
        })
      }
      return toMediaDto(await loadMediaRow(tx, id))
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'identifier_taken',
        'Ya existe un medio con ese folio',
      )
    }
    throw error
  }
}

export async function replaceMediaPermissions(
  db: Database,
  actor: Actor,
  id: string,
  nodeIds: string[],
): Promise<MediaDto> {
  const scope = await loadScope(db, actor)
  return db.transaction(async (tx) => {
    const current = await loadMediaRow(tx, id)
    if (!mediaInScope(scope, current.permission_nodes ?? [])) {
      throw new AppError(404, 'not_found', 'Medio no encontrado')
    }
    if (current.status === 'retired') {
      throw new AppError(409, 'invalid_state', 'El medio está dado de baja')
    }
    const nodes = await validatePermissionNodes(tx, scope, nodeIds)
    await writePermissionNodes(tx, id, nodes)
    await recordAudit(tx, {
      actorId: actor.id,
      entityType: 'access_media',
      entityId: id,
      action: 'permissions_updated',
      data: { permissionNodeIds: nodes },
    })
    return toMediaDto(await loadMediaRow(tx, id))
  })
}
