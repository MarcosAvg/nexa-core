import { sql, type SQL } from 'drizzle-orm'

import { fuzzySearchCondition } from '../db/search.js'

const NAMED_ENTITIES: Array<[string, string]> = [
  ['media_type', 'media_types'],
  ['role', 'roles'],
  ['building', 'buildings'],
  ['floor', 'floors'],
  ['special_access', 'special_accesses'],
  ['organizational_unit', 'organizational_units'],
  ['schedule', 'schedules'],
  ['document_template', 'document_templates'],
  ['provisional_access_reason', 'provisional_access_reasons'],
]

function personExpressions(alias: string): SQL[] {
  return [sql`${sql.raw(alias)}.first_name`, sql`${sql.raw(alias)}.last_name`]
}

function pushCandidate(
  candidates: SQL[],
  type: string,
  condition: SQL | null,
  query: SQL,
) {
  if (!condition) return
  candidates.push(
    sql`select ${type}::text as entity_type, c.id::text as entity_id
      from (${query}) c`,
  )
}

function catalogCandidates(term: string): SQL[] {
  const candidates: SQL[] = []
  for (const [type, table] of NAMED_ENTITIES) {
    const condition = fuzzySearchCondition([sql`name`], term)
    pushCandidate(
      candidates,
      type,
      condition,
      sql`select id from public.${sql.raw(table)} where ${condition}`,
    )
  }
  return candidates
}

function personCandidates(term: string): SQL[] {
  const candidates: SQL[] = []
  const condition = fuzzySearchCondition(personExpressions('p'), term)
  pushCandidate(
    candidates,
    'personnel',
    condition,
    sql`select p.id from public.personnel p where ${condition}`,
  )
  pushCandidate(
    candidates,
    'signed_document',
    condition,
    sql`select sd.id from public.signed_documents sd
      join public.personnel p on p.id = sd.person_id
      where ${condition}`,
  )
  const entryCondition = fuzzySearchCondition(
    [
      sql`coalesce(p.first_name || ' ' || p.last_name, e.external_first_name || ' ' || e.external_last_name)`,
      sql`coalesce(p.employee_number, e.external_employee_number)`,
    ],
    term,
  )
  pushCandidate(
    candidates,
    'provisional_access_entry',
    entryCondition,
    sql`select e.id from public.provisional_access_entries e
      left join public.personnel p on p.id = e.person_id
      where ${entryCondition}`,
  )
  pushCandidate(
    candidates,
    'temporary_access_pass',
    condition,
    sql`select tp.id from public.temporary_access_passes tp
      join public.personnel p on p.id = tp.person_id
      where ${condition}`,
  )
  return candidates
}

function mediaCandidates(term: string): SQL[] {
  const candidates: SQL[] = []
  const condition = fuzzySearchCondition(
    [sql`m.identifier`, sql`mt.name`],
    term,
  )
  pushCandidate(
    candidates,
    'access_media',
    condition,
    sql`select m.id from public.access_media m
      join public.media_types mt on mt.id = m.media_type_id
      where ${condition}`,
  )
  const assignmentCondition = fuzzySearchCondition(
    [sql`m.identifier`, ...personExpressions('p')],
    term,
  )
  pushCandidate(
    candidates,
    'media_assignment',
    assignmentCondition,
    sql`select ma.id from public.media_assignments ma
      join public.access_media m on m.id = ma.media_id
      join public.personnel p on p.id = ma.person_id
      where ${assignmentCondition}`,
  )
  return candidates
}

function userAndTicketCandidates(term: string): SQL[] {
  const candidates: SQL[] = []
  const userCondition = fuzzySearchCondition(
    [sql`u.full_name`, sql`u.email`],
    term,
  )
  pushCandidate(
    candidates,
    'user',
    userCondition,
    sql`select u.id from public.users u where ${userCondition}`,
  )
  const ticketCondition = fuzzySearchCondition(
    [...personExpressions('p'), sql`m.identifier`, sql`t.description`],
    term,
  )
  pushCandidate(
    candidates,
    'ticket',
    ticketCondition,
    sql`select t.id from public.tickets t
      left join public.personnel p on p.id = t.target_person_id
      left join public.access_media m on m.id = t.target_media_id
      where ${ticketCondition}`,
  )
  return candidates
}

function entityCandidates(term: string): SQL[] {
  return [
    ...userAndTicketCandidates(term),
    ...personCandidates(term),
    ...mediaCandidates(term),
    ...catalogCandidates(term),
  ]
}

export function auditSearchCondition(term: string): SQL | null {
  const normalized = term.trim()
  if (!normalized) return null
  const parts: SQL[] = []
  const actorCondition = fuzzySearchCondition(
    [sql`u.full_name`, sql`u.email`],
    normalized,
  )
  if (actorCondition) parts.push(actorCondition)
  const candidates = entityCandidates(normalized)
  if (candidates.length > 0) {
    parts.push(
      sql`(a.entity_type, a.entity_id) in (
        ${sql.join(candidates, sql` union all `)}
      )`,
    )
  }
  if (parts.length === 0) return null
  return sql`(${sql.join(parts, sql` or `)})`
}
