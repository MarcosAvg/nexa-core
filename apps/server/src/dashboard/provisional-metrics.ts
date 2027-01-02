import type { Actor } from '../auth/authorization.js'
import type { Database } from '../db/client.js'
import { getInstanceSettings } from '../documents/settings.js'
import { aggregateEntries } from '../provisional-access/aggregate.js'
import { loadEntries } from '../provisional-access/entry-read.js'
import { provisionalEntryListQuerySchema } from '../provisional-access/schemas.js'
import type { ProvisionalAccessStatus } from '../provisional-access/schemas.js'

export type ProvisionalDashboardDto = {
  date: string
  total: number
  uniquePeople: number
  recent: Array<{
    id: string
    personName: string
    buildingName: string
    reasonName: string
    recordedAt: string
    statusAtRegistration: ProvisionalAccessStatus
  }>
}

function todayInTimezone(timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const pick = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? ''
  return `${pick('year')}-${pick('month')}-${pick('day')}`
}

export async function getProvisionalDashboard(
  db: Database,
  actor: Actor,
): Promise<ProvisionalDashboardDto> {
  const settings = await getInstanceSettings(db)
  const date = todayInTimezone(settings.timezone)
  const query = provisionalEntryListQuerySchema.parse({
    from: date,
    to: date,
  })
  const entries = await loadEntries(db, actor, query)
  const metrics = aggregateEntries(entries, settings.timezone)
  return {
    date,
    total: metrics.total,
    uniquePeople: metrics.uniquePeople,
    recent: entries.slice(0, 5).map((entry) => ({
      id: entry.id,
      personName: entry.personName,
      buildingName: entry.buildingName,
      reasonName: entry.reasonName,
      recordedAt: entry.recordedAt,
      statusAtRegistration: entry.statusAtRegistration,
    })),
  }
}
