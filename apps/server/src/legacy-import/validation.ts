import { sql, type SQL } from 'drizzle-orm'

import type { Executor } from '../db/client.js'

export type ValidationReport = {
  counts: Record<string, number>
  issues: string[]
  validatedAt: string
}

const COUNT_QUERIES: Array<[string, SQL]> = [
  ['buildings', sql`select count(*)::text as count from public.buildings`],
  ['floors', sql`select count(*)::text as count from public.floors`],
  [
    'dependencies',
    sql`select count(*)::text as count from public.organizational_units`,
  ],
  ['schedules', sql`select count(*)::text as count from public.schedules`],
  ['mediaTypes', sql`select count(*)::text as count from public.media_types`],
  [
    'templates',
    sql`select count(*)::text as count from public.document_templates`,
  ],
  ['personnel', sql`select count(*)::text as count from public.personnel`],
  [
    'personnelPhones',
    sql`select count(*)::text as count from public.personnel where phone is not null`,
  ],
  [
    'personFloorAccess',
    sql`select count(*)::text as count from public.person_floor_access`,
  ],
  [
    'personSpecialAccess',
    sql`select count(*)::text as count from public.person_special_access`,
  ],
  ['media', sql`select count(*)::text as count from public.access_media`],
  [
    'mediaAvailable',
    sql`select count(*)::text as count from public.access_media where status = 'available'`,
  ],
  [
    'mediaAssigned',
    sql`select count(*)::text as count from public.access_media where status = 'assigned'`,
  ],
  [
    'mediaDelivered',
    sql`select count(*)::text as count from public.access_media where status = 'delivered'`,
  ],
  [
    'mediaBlocked',
    sql`select count(*)::text as count from public.access_media where status = 'blocked'`,
  ],
  [
    'mediaRetired',
    sql`select count(*)::text as count from public.access_media where status = 'retired'`,
  ],
  [
    'assignmentsActive',
    sql`select count(*)::text as count from public.media_assignments where ended_at is null`,
  ],
  [
    'assignmentsEnded',
    sql`select count(*)::text as count from public.media_assignments where ended_at is not null`,
  ],
  [
    'signedDocuments',
    sql`select count(*)::text as count from public.signed_documents`,
  ],
  [
    'signedGenerated',
    sql`select count(*)::text as count from public.signed_documents where kind = 'generated'`,
  ],
  [
    'signedLegacy',
    sql`select count(*)::text as count from public.signed_documents where kind = 'legacy'`,
  ],
  [
    'ticketsOpen',
    sql`select count(*)::text as count from public.tickets where status = 'open'`,
  ],
  ['users', sql`select count(*)::text as count from public.users`],
]

async function count(tx: Executor, query: SQL): Promise<number> {
  const result = await tx.execute(query)
  const row = result.rows[0] as { count?: string | number } | undefined
  return Number(row?.count ?? 0)
}

async function collectCounts(tx: Executor): Promise<Record<string, number>> {
  const counts: Record<string, number> = {}
  for (const [key, query] of COUNT_QUERIES) {
    counts[key] = await count(tx, query)
  }
  return counts
}

async function collectIssues(tx: Executor): Promise<string[]> {
  const issues: string[] = []
  const withoutArea = await count(
    tx,
    sql`select count(*)::text as count from public.personnel
        where btrim(area_team) = '' or btrim(position) = ''`,
  )
  if (withoutArea > 0) issues.push(`${withoutArea} personas sin área o puesto`)
  const withoutFloor = await count(
    tx,
    sql`select count(*)::text as count from public.personnel p
        where not exists (select 1 from public.floors f where f.building_id = p.building_id and f.id = p.base_floor_id)`,
  )
  if (withoutFloor > 0)
    issues.push(`${withoutFloor} personas con piso base inválido`)
  const deliveredWithoutDoc = await count(
    tx,
    sql`select count(*)::text as count from public.access_media m
        where m.status = 'delivered' and not exists (
          select 1 from public.media_assignments ma
          join public.signed_documents sd on sd.assignment_id = ma.id
          where ma.media_id = m.id and ma.ended_at is null
        )`,
  )
  if (deliveredWithoutDoc > 0) {
    issues.push(`${deliveredWithoutDoc} medios entregados sin responsiva`)
  }
  return issues
}

export async function buildValidationReport(
  tx: Executor,
): Promise<ValidationReport> {
  return {
    counts: await collectCounts(tx),
    issues: await collectIssues(tx),
    validatedAt: new Date().toISOString(),
  }
}
