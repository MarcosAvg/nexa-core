import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope } from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'
import { requireMediaType } from '../media/inventory.js'
import type { TicketTarget } from './repository.js'

export async function validateAssignmentRequest(input: {
  tx: Executor
  actor: Actor
  target: TicketTarget | null
  requestData: Record<string, unknown>
}): Promise<void> {
  const { tx, actor, target, requestData } = input
  if (target?.kind !== 'person') {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  if (target.row.administrative_status !== 'active') {
    throw new AppError(409, 'invalid_state', 'La persona no está activa')
  }
  const mediaTypeId = String(requestData.mediaTypeId ?? '')
  const scope = await loadScope(tx, actor)
  const typeResult = await tx.execute(sql`
    select is_active from public.media_types
    where id = ${mediaTypeId} limit 1
  `)
  const mediaType = typeResult.rows[0] as { is_active: boolean } | undefined
  if (!mediaType || !mediaType.is_active) {
    throw new AppError(
      422,
      'invalid_media_type',
      'El tipo de medio no está disponible',
    )
  }
  await requireMediaType(tx, scope, mediaTypeId)
  await assertPersonHasMediaTypeAccess(tx, target.row.id, mediaTypeId)
}

async function personHasMediaTypeAccess(
  tx: Executor,
  personId: string,
  mediaTypeId: string,
): Promise<boolean> {
  const result = await tx.execute(sql`
    select 1 from public.person_floor_access
    where person_id = ${personId} and media_type_id = ${mediaTypeId}
    limit 1
  `)
  return result.rows.length > 0
}

export async function assertPersonHasMediaTypeAccess(
  tx: Executor,
  personId: string,
  mediaTypeId: string,
): Promise<void> {
  if (await personHasMediaTypeAccess(tx, personId, mediaTypeId)) return
  throw new AppError(
    422,
    'access_required',
    'La persona no tiene accesos autorizados de este tipo de medio',
  )
}
