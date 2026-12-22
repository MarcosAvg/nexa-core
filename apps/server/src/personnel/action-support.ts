import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  personnelInScope,
  type Scope,
} from '../authorization/scope.js'
import type { Executor } from '../db/client.js'
import {
  isCheckViolation,
  isForeignKeyViolation,
  isTriggerException,
} from '../db/errors.js'
import { AppError } from '../http/errors.js'
import { notifyScopeManagers } from '../notifications/emit.js'
import {
  loadPersonnelRow,
  personScopeTarget,
  type PersonnelRow,
} from './repository.js'

export type ActionBase = {
  tx: Executor
  actor: Actor
  ticketId?: string | null
}

export type SimpleActionInput = ActionBase & { id: string }

export function translatePersonnelError(error: unknown): never {
  if (error instanceof AppError) throw error
  if (
    isCheckViolation(error) ||
    isForeignKeyViolation(error) ||
    isTriggerException(error)
  ) {
    throw new AppError(
      422,
      'invalid_personnel',
      'Los datos del personal no son válidos',
    )
  }
  throw error
}

export function valueOr<T>(value: T | undefined, fallback: T): T {
  return value === undefined ? fallback : value
}

export function nullableUpdate(
  value: string | null | undefined,
  column: string,
) {
  if (value === undefined) return sql.raw(column)
  if (value === null) return sql`null`
  return sql`${value}`
}

export async function requireScopedPerson(
  tx: Executor,
  actor: Actor,
  id: string,
): Promise<{ scope: Scope; row: PersonnelRow }> {
  const scope = await loadScope(tx, actor)
  const row = await loadPersonnelRow(tx, id)
  if (!personnelInScope(scope, personScopeTarget(row))) {
    throw new AppError(404, 'not_found', 'Persona no encontrada')
  }
  return { scope, row }
}

type ActionRecordInput = {
  tx: Executor
  actor: Actor
  row: PersonnelRow
  actionType: string
  payload: Record<string, unknown>
  ticketId?: string | null
}

export async function recordPersonnelAction(
  input: ActionRecordInput,
): Promise<void> {
  const action = await input.tx.execute(sql`
    insert into public.inventory_actions (
      action_type, actor_id, target_person_id, ticket_id, payload
    ) values (
      ${input.actionType}, ${input.actor.id}, ${input.row.id},
      ${input.ticketId ?? null}, ${JSON.stringify(input.payload)}::jsonb
    ) returning id
  `)
  const actionId = (action.rows[0] as { id: string }).id
  await recordAudit(input.tx, {
    actorId: input.actor.id,
    entityType: 'personnel',
    entityId: input.row.id,
    action: input.actionType,
    data: input.payload,
    ticketId: input.ticketId ?? null,
    inventoryActionId: actionId,
  })
  await notifyScopeManagers(input.tx, {
    actorId: input.actor.id,
    capability: 'personnel.manage',
    eventType: 'personnel.changed',
    resourceType: 'personnel',
    resourceId: input.row.id,
    matches: (scope) => personnelInScope(scope, personScopeTarget(input.row)),
  })
}

export async function replaceScheduleDays(
  tx: Executor,
  personnelId: string,
  days: number[],
): Promise<void> {
  await tx.execute(
    sql`delete from public.personnel_schedule_days where personnel_id = ${personnelId}`,
  )
  const unique = [...new Set(days)]
  await tx.execute(sql`
    insert into public.personnel_schedule_days (personnel_id, day_of_week)
    select ${personnelId},
      jsonb_array_elements_text(${JSON.stringify(unique)}::jsonb)::smallint
  `)
}
