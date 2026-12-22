import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'

export type AuditRecord = {
  actorId: string
  entityType: string
  entityId: string
  action: string
  data?: Record<string, unknown>
  ticketId?: string | null
  inventoryActionId?: string | null
}

export async function recordAudit(
  tx: Executor,
  record: AuditRecord,
): Promise<void> {
  await tx.execute(sql`
    insert into public.audit_events (
      actor_id, entity_type, entity_id, action, data, ticket_id,
      inventory_action_id
    ) values (
      ${record.actorId},
      ${record.entityType},
      ${record.entityId},
      ${record.action},
      ${JSON.stringify(record.data ?? {})}::jsonb,
      ${record.ticketId ?? null},
      ${record.inventoryActionId ?? null}
    )
  `)
}
