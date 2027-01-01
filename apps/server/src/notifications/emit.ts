import { sql } from 'drizzle-orm'

import type { Capability } from '../authorization/capabilities.js'
import { loadScopeForUserId, type Scope } from '../authorization/scope.js'
import type { Executor } from '../db/client.js'

export type NotificationInput = {
  userId: string
  eventType: string
  resourceType?: string | null
  resourceId?: string | null
  ticketId?: string | null
}

export async function notify(
  tx: Executor,
  input: NotificationInput,
): Promise<void> {
  await tx.execute(sql`
    insert into public.notifications (
      user_id, event_type, resource_type, resource_id, ticket_id
    ) values (
      ${input.userId},
      ${input.eventType},
      ${input.resourceType ?? null},
      ${input.resourceId ?? null},
      ${input.ticketId ?? null}
    )
  `)
}

export type ScopeNotificationInput = {
  actorId: string
  capability: Capability
  requiredCapability?: Capability
  eventType: string
  resourceType: string
  resourceId: string
  matches: (scope: Scope) => boolean
}

type CandidateRow = { id: string; has_global_scope: boolean }

export async function notifyScopeManagers(
  tx: Executor,
  input: ScopeNotificationInput,
): Promise<void> {
  const required = input.requiredCapability
    ? sql`and exists (
        select 1 from public.role_capabilities rc2
        where rc2.role_id = r.id
          and rc2.capability_code = ${input.requiredCapability}
      )`
    : sql``
  const result = await tx.execute(sql`
    select distinct u.id, u.has_global_scope
    from public.users u
    join public.roles r on r.id = u.role_id and r.is_active
    join public.role_capabilities rc
      on rc.role_id = r.id and rc.capability_code = ${input.capability}
    where u.is_active and u.deleted_at is null and u.id <> ${input.actorId}
      ${required}
  `)

  for (const row of result.rows as CandidateRow[]) {
    const scope = row.has_global_scope
      ? {
          hasGlobalScope: true,
          locationNodeIds: new Set<string>(),
          organizationalUnitIds: new Set<string>(),
        }
      : await loadScopeForUserId(tx, row.id)
    if (input.matches(scope)) {
      await notify(tx, {
        userId: row.id,
        eventType: input.eventType,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
      })
    }
  }
}
