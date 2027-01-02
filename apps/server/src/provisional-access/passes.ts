import { randomBytes } from 'node:crypto'

import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import { loadScope, personnelInScope } from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import { isUniqueViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import { loadPersonnelRow, personScopeTarget } from '../personnel/repository.js'
import {
  entryInScope,
  isReferenceMediaType,
  mediaTypeReferencedInScope,
  referenceBuildingsForMediaType,
  requireReferenceMediaTypes,
  statusForPersonInBuilding,
} from './access.js'
import { getEntryDto, type ProvisionalEntryDto } from './entry-read.js'
import { requireEntryBuilding, requireEntryFloor } from './entry-location.js'
import { insertEntryRecord } from './entry-write.js'
import { extractPassToken } from './pass-token.js'
import {
  getPassDto,
  loadPassByToken,
  loadScopedPass,
  type TemporaryPassDto,
} from './pass-read.js'
import { requireActiveReason } from './reasons.js'
import type {
  TemporaryPassCreateInput,
  TemporaryPassScanInput,
} from './schemas.js'

const COOLDOWN_MS = 60_000

async function validatePassTarget(
  tx: Executor,
  actor: Actor,
  input: TemporaryPassCreateInput,
): Promise<void> {
  const scope = await loadScope(tx, actor)
  const person = await loadPersonnelRow(tx, input.personId)
  if (!personnelInScope(scope, personScopeTarget(person))) {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  if (person.administrative_status !== 'active') {
    throw new AppError(409, 'invalid_state', 'La persona no está activa')
  }
  const media = await tx.execute(
    sql`select id from public.media_types where id = ${input.mediaTypeId} limit 1`,
  )
  if ((media.rowCount ?? 0) === 0) {
    throw new AppError(404, 'not_found', 'Tipo de medio no encontrado')
  }
  const buildings = await referenceBuildingsForMediaType(tx, input.mediaTypeId)
  if (buildings.length === 0) {
    throw new AppError(
      422,
      'media_type_not_reference',
      'El tipo de medio no es de referencia en ningún edificio',
    )
  }
  if (!mediaTypeReferencedInScope(scope, buildings)) {
    throw new AppError(404, 'not_found', 'Tipo de medio no encontrado')
  }
  await requireActiveReason(tx, input.reasonId)
}

export async function createPass(
  db: Database,
  actor: Actor,
  input: TemporaryPassCreateInput,
): Promise<TemporaryPassDto> {
  try {
    return await db.transaction(async (tx) => {
      await validatePassTarget(tx, actor, input)
      const token = randomBytes(32).toString('base64url')
      const created = await tx.execute(sql`
        insert into public.temporary_access_passes (
          token, person_id, media_type_id, reason_id, created_by
        ) values (
          ${token}, ${input.personId}, ${input.mediaTypeId},
          ${input.reasonId}, ${actor.id}
        ) returning id
      `)
      const id = (created.rows[0] as { id: string }).id
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'temporary_access_pass',
        entityId: id,
        action: 'created',
        data: input,
      })
      return getPassDto(tx, id)
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'pass_exists',
        'La persona ya tiene un pase vigente para este medio',
      )
    }
    throw error
  }
}

export async function revokePass(
  db: Database,
  actor: Actor,
  id: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    const pass = await loadScopedPass(tx, id)
    if (!pass) throw new AppError(404, 'not_found', 'Pase no encontrado')
    const scope = await loadScope(tx, actor)
    if (!entryInScope(scope, pass.building_id, pass.organizational_unit_id)) {
      throw new AppError(404, 'not_found', 'Pase no encontrado')
    }
    await tx.execute(
      sql`delete from public.temporary_access_passes where id = ${id}`,
    )
    await recordAudit(tx, {
      actorId: actor.id,
      entityType: 'temporary_access_pass',
      entityId: id,
      action: 'revoked',
      data: { personId: pass.person_id, mediaTypeId: pass.media_type_id },
    })
  })
}

async function assertCooldown(tx: Executor, personId: string): Promise<void> {
  const result = await tx.execute(sql`
    select recorded_at from public.provisional_access_entries
    where person_id = ${personId}
    order by recorded_at desc limit 1
  `)
  const row = result.rows[0] as { recorded_at: Date | string } | undefined
  if (!row) return
  const elapsed = Date.now() - new Date(row.recorded_at).getTime()
  if (elapsed >= COOLDOWN_MS) return
  const seconds = Math.max(1, Math.ceil((COOLDOWN_MS - elapsed) / 1000))
  throw new AppError(
    409,
    'cooldown',
    `Ya se registró un ingreso para esta persona. Espera ${seconds} s.`,
    {
      details: { retryAfterSeconds: seconds },
      headers: { 'Retry-After': String(seconds) },
    },
  )
}

async function insertScannedEntry(
  tx: Executor,
  actor: Actor,
  input: TemporaryPassScanInput,
  token: string,
): Promise<string> {
  const pass = await loadPassByToken(tx, token)
  if (!pass) {
    throw new AppError(
      404,
      'invalid_pass',
      'No se encontró un pase vigente o fue revocado',
    )
  }
  if (pass.administrative_status !== 'active') {
    throw new AppError(409, 'invalid_state', 'La persona no está activa')
  }
  const scope = await loadScope(tx, actor)
  await requireEntryBuilding(tx, scope, input.buildingId)
  await requireEntryFloor(tx, input.buildingId, input.floorId)
  if (!entryInScope(scope, input.buildingId, pass.organizational_unit_id)) {
    throw new AppError(404, 'not_found', 'Edificio no encontrado')
  }
  if (!(await isReferenceMediaType(tx, input.buildingId, pass.media_type_id))) {
    throw new AppError(
      422,
      'pass_not_applicable',
      'El pase no corresponde a los medios de referencia del edificio',
    )
  }
  await assertCooldown(tx, pass.person_id)
  await requireReferenceMediaTypes(tx, input.buildingId)
  const status = await statusForPersonInBuilding(
    tx,
    pass.person_id,
    input.buildingId,
  )
  return insertEntryRecord(tx, actor, {
    personId: pass.person_id,
    external: null,
    buildingId: input.buildingId,
    floorId: input.floorId,
    mediaTypeId: pass.media_type_id,
    reasonId: pass.reason_id,
    comments: null,
    passId: pass.id,
    status,
  })
}

export async function scanPass(
  db: Database,
  actor: Actor,
  input: TemporaryPassScanInput,
): Promise<ProvisionalEntryDto> {
  const token = extractPassToken(input.token)
  if (!token) {
    throw new AppError(422, 'invalid_token', 'El QR no es válido')
  }
  return db.transaction(async (tx) => {
    const id = await insertScannedEntry(tx, actor, input, token)
    return getEntryDto(tx, id)
  })
}

export async function revokePassesForMediaType(
  tx: Executor,
  actorId: string,
  personId: string,
  mediaTypeId: string,
): Promise<void> {
  const deleted = await tx.execute(sql`
    delete from public.temporary_access_passes
    where person_id = ${personId} and media_type_id = ${mediaTypeId}
    returning id
  `)
  for (const row of deleted.rows as { id: string }[]) {
    await recordAudit(tx, {
      actorId,
      entityType: 'temporary_access_pass',
      entityId: row.id,
      action: 'revoked_automatically',
      data: { personId, mediaTypeId, reason: 'media_assigned' },
    })
  }
}

export async function revokePassesForPerson(
  tx: Executor,
  actorId: string,
  personId: string,
  reason: string,
): Promise<void> {
  const deleted = await tx.execute(sql`
    delete from public.temporary_access_passes
    where person_id = ${personId}
    returning id, media_type_id
  `)
  for (const row of deleted.rows as { id: string; media_type_id: string }[]) {
    await recordAudit(tx, {
      actorId,
      entityType: 'temporary_access_pass',
      entityId: row.id,
      action: 'revoked_automatically',
      data: { personId, mediaTypeId: row.media_type_id, reason },
    })
  }
}
