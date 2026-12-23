import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'
import type { TicketCreateInput } from './schemas.js'
import type { DuplicateTicket } from './shared.js'

export async function findDuplicateTickets(
  tx: Executor,
  input: TicketCreateInput,
  requestData: Record<string, unknown>,
): Promise<DuplicateTicket[]> {
  const activeStatuses = sql`('open', 'in_progress', 'paused')`
  let condition: ReturnType<typeof sql>
  if (input.type === 'creation') {
    const firstName = String(requestData.firstName ?? '')
    const lastName = String(requestData.lastName ?? '')
    const email =
      typeof requestData.email === 'string'
        ? requestData.email.trim().toLowerCase()
        : ''
    condition = email
      ? sql`lower(t.request_data->>'email') = ${email}`
      : sql`lower(t.request_data->>'firstName') = lower(${firstName})
          and lower(t.request_data->>'lastName') = lower(${lastName})`
  } else if (input.targetPersonId) {
    condition = sql`t.target_person_id = ${input.targetPersonId}`
  } else {
    condition = sql`t.target_media_id = ${input.targetMediaId ?? null}`
  }
  const rows = await tx.execute(sql`
    select t.id, t.status, t.created_at
    from public.tickets t
    where t.type = ${input.type}
      and t.status in ${activeStatuses}
      and ${condition}
    order by t.created_at, t.id
  `)
  return (
    rows.rows as { id: string; status: string; created_at: Date | string }[]
  ).map((row) => ({
    id: row.id,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
  }))
}
