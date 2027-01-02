import type { ProvisionalEntryDto } from './entry-read.js'
import {
  PROVISIONAL_ACCESS_STATUSES,
  type ProvisionalAccessStatus,
} from './schemas.js'

type ReasonMetric = {
  reasonId: string
  reasonName: string
  count: number
  people: number
  percent: number
}

type GroupMetric = {
  id: string
  name: string
  count: number
  people: number
  percent: number
}

type StatusMetric = {
  status: ProvisionalAccessStatus
  count: number
  percent: number
}

type OperatorMetric = {
  name: string
  count: number
  percent: number
}

type TrendMetric = { date: string; count: number }

export type PersonSummary = {
  personId: string
  personName: string
  employeeNumber: string | null
  organizationalUnitName: string
  buildingName: string
  count: number
  reasons: Array<{ name: string; count: number }>
  firstAt: string
  lastAt: string
  latestStatus: ProvisionalAccessStatus
  operators: string[]
}

export type ProvisionalAccessMetrics = {
  total: number
  uniquePeople: number
  averagePerPerson: number
  recurrent: number
  frequent: number
  distinctReasons: number
  topReason: { name: string; count: number } | null
  byReason: ReasonMetric[]
  byBuilding: GroupMetric[]
  byUnit: GroupMetric[]
  byStatus: StatusMetric[]
  byOperator: OperatorMetric[]
  trend: TrendMetric[]
  people: PersonSummary[]
}

function percent(count: number, total: number): number {
  return total === 0 ? 0 : Math.round((count / total) * 1000) / 10
}

function localDate(iso: string, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(iso))
  const pick = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? ''
  return `${pick('year')}-${pick('month')}-${pick('day')}`
}

function sortedByCount<T extends { count: number }>(
  items: T[],
  name: (item: T) => string,
): T[] {
  return [...items].sort(
    (a, b) => b.count - a.count || name(a).localeCompare(name(b), 'es'),
  )
}

function reasonMetrics(
  entries: ProvisionalEntryDto[],
  total: number,
): ReasonMetric[] {
  const map = new Map<string, ReasonMetric & { peopleSet: Set<string> }>()
  for (const entry of entries) {
    const item = map.get(entry.reasonId) ?? {
      reasonId: entry.reasonId,
      reasonName: entry.reasonName,
      count: 0,
      people: 0,
      percent: 0,
      peopleSet: new Set<string>(),
    }
    item.count += 1
    item.peopleSet.add(entry.personId ?? `external:${entry.id}`)
    map.set(entry.reasonId, item)
  }
  return sortedByCount([...map.values()], (item) => item.reasonName).map(
    ({ peopleSet, ...item }) => ({
      ...item,
      people: peopleSet.size,
      percent: percent(item.count, total),
    }),
  )
}

function groupMetrics(
  entries: ProvisionalEntryDto[],
  total: number,
  key: (entry: ProvisionalEntryDto) => string,
  name: (entry: ProvisionalEntryDto) => string,
): GroupMetric[] {
  const map = new Map<string, GroupMetric & { peopleSet: Set<string> }>()
  for (const entry of entries) {
    const id = key(entry)
    const item = map.get(id) ?? {
      id,
      name: name(entry),
      count: 0,
      people: 0,
      percent: 0,
      peopleSet: new Set<string>(),
    }
    item.count += 1
    item.peopleSet.add(entry.personId ?? `external:${entry.id}`)
    map.set(id, item)
  }
  return sortedByCount([...map.values()], (item) => item.name).map(
    ({ peopleSet, ...item }) => ({
      ...item,
      people: peopleSet.size,
      percent: percent(item.count, total),
    }),
  )
}

function statusMetrics(
  entries: ProvisionalEntryDto[],
  total: number,
): StatusMetric[] {
  return PROVISIONAL_ACCESS_STATUSES.map((status) => {
    const count = entries.filter(
      (entry) => entry.statusAtRegistration === status,
    ).length
    return { status, count, percent: percent(count, total) }
  })
}

function operatorMetrics(
  entries: ProvisionalEntryDto[],
  total: number,
): OperatorMetric[] {
  const map = new Map<string, number>()
  for (const entry of entries) {
    map.set(entry.recordedByName, (map.get(entry.recordedByName) ?? 0) + 1)
  }
  return sortedByCount(
    [...map].map(([name, count]) => ({
      name,
      count,
      percent: percent(count, total),
    })),
    (item) => item.name,
  )
}

function trendMetrics(
  entries: ProvisionalEntryDto[],
  timezone: string,
): TrendMetric[] {
  const map = new Map<string, number>()
  for (const entry of entries) {
    const date = localDate(entry.recordedAt, timezone)
    map.set(date, (map.get(date) ?? 0) + 1)
  }
  return [...map]
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

type PersonAccumulator = {
  personId: string
  personName: string
  employeeNumber: string | null
  organizationalUnitName: string
  buildingName: string
  reasons: Map<string, number>
  operators: Set<string>
  firstAt: string
  lastAt: string
  latestStatus: ProvisionalAccessStatus
  latestAt: number
}

function accumulatePerson(
  entry: ProvisionalEntryDto,
  map: Map<string, PersonAccumulator>,
): void {
  const at = new Date(entry.recordedAt).getTime()
  const key = entry.personId ?? `external:${entry.id}`
  const current = map.get(key)
  if (!current) {
    map.set(key, {
      personId: key,
      personName: entry.personName,
      employeeNumber: entry.employeeNumber,
      organizationalUnitName: entry.organizationalUnitName,
      buildingName: entry.buildingName,
      reasons: new Map([[entry.reasonName, 1]]),
      operators: new Set([entry.recordedByName]),
      firstAt: entry.recordedAt,
      lastAt: entry.recordedAt,
      latestStatus: entry.statusAtRegistration,
      latestAt: at,
    })
    return
  }
  current.reasons.set(
    entry.reasonName,
    (current.reasons.get(entry.reasonName) ?? 0) + 1,
  )
  current.operators.add(entry.recordedByName)
  if (entry.recordedAt < current.firstAt) current.firstAt = entry.recordedAt
  if (entry.recordedAt > current.lastAt) current.lastAt = entry.recordedAt
  if (at >= current.latestAt) {
    current.latestAt = at
    current.latestStatus = entry.statusAtRegistration
  }
}

function personSummaries(entries: ProvisionalEntryDto[]): PersonSummary[] {
  const map = new Map<string, PersonAccumulator>()
  for (const entry of entries) accumulatePerson(entry, map)
  return [...map.values()]
    .map((person) => ({
      personId: person.personId,
      personName: person.personName,
      employeeNumber: person.employeeNumber,
      organizationalUnitName: person.organizationalUnitName,
      buildingName: person.buildingName,
      count: [...person.reasons.values()].reduce((sum, n) => sum + n, 0),
      reasons: [...person.reasons]
        .map(([name, count]) => ({ name, count }))
        .sort(
          (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'),
        ),
      firstAt: person.firstAt,
      lastAt: person.lastAt,
      latestStatus: person.latestStatus,
      operators: [...person.operators].sort((a, b) => a.localeCompare(b, 'es')),
    }))
    .sort(
      (a, b) =>
        b.count - a.count || a.personName.localeCompare(b.personName, 'es'),
    )
}

export function aggregateEntries(
  entries: ProvisionalEntryDto[],
  timezone: string,
): ProvisionalAccessMetrics {
  const total = entries.length
  const people = personSummaries(entries)
  const byReason = reasonMetrics(entries, total)
  const topReason = byReason[0]
    ? { name: byReason[0].reasonName, count: byReason[0].count }
    : null
  return {
    total,
    uniquePeople: people.length,
    averagePerPerson:
      people.length === 0 ? 0 : Math.round((total / people.length) * 100) / 100,
    recurrent: people.filter((person) => person.count >= 2).length,
    frequent: people.filter((person) => person.count >= 3).length,
    distinctReasons: byReason.length,
    topReason,
    byReason,
    byBuilding: groupMetrics(
      entries,
      total,
      (entry) => entry.buildingId,
      (entry) => entry.buildingName,
    ),
    byUnit: groupMetrics(
      entries,
      total,
      (entry) => entry.organizationalUnitId,
      (entry) => entry.organizationalUnitName,
    ),
    byStatus: statusMetrics(entries, total),
    byOperator: operatorMetrics(entries, total),
    trend: trendMetrics(entries, timezone),
    people,
  }
}

export const PROVISIONAL_ACCESS_STATUS_LABELS: Record<
  ProvisionalAccessStatus,
  string
> = {
  without_media: 'Sin medio',
  in_process: 'En proceso',
  pending_delivery: 'Pendiente de entrega',
  delivered: 'Entregado',
  blocked: 'Bloqueado',
}
