import { sql, type SQL } from 'drizzle-orm'

import type { Actor } from '../../auth/authorization.js'
import {
  loadScope,
  personnelScopeCondition,
} from '../../authorization/scope.js'
import type { Executor } from '../../db/client.js'
import { fuzzySearchCondition, looseSearchCondition } from '../../db/search.js'
import {
  normalizePersonName,
  similarPersonNames,
} from '../../personnel/name-match.js'
import type { ImportPersonCandidate } from './dto.js'

export function normalizeLookup(value: string): string {
  return normalizePersonName(value)
}

export function resolveByName<T extends { id: string; name: string }>(
  items: T[],
  raw: string,
  label: string,
): { item: T | null; error: string | null } {
  const value = raw.trim()
  if (!value) return { item: null, error: null }
  const normalized = normalizeLookup(value)
  const matches = items.filter(
    (item) => normalizeLookup(item.name) === normalized,
  )
  if (matches.length === 0) {
    return { item: null, error: `No se encontró ${label} "${value}"` }
  }
  if (matches.length > 1) {
    return { item: null, error: `${label} "${value}" no es único` }
  }
  return { item: matches[0] ?? null, error: null }
}

export function resolveListByName<T extends { id: string; name: string }>(
  items: T[],
  raw: string,
): { items: T[]; unknown: string[] } {
  const tokens = raw
    .split(/[,;|]/)
    .map((token) => token.trim())
    .filter(Boolean)
  const resolved: T[] = []
  const unknown: string[] = []
  const seen = new Set<string>()
  for (const token of tokens) {
    const normalized = normalizeLookup(token)
    const matches = items.filter(
      (item) => normalizeLookup(item.name) === normalized,
    )
    if (matches.length !== 1) {
      unknown.push(token)
      continue
    }
    const item = matches[0]
    if (item && !seen.has(item.id)) {
      seen.add(item.id)
      resolved.push(item)
    }
  }
  return { items: resolved, unknown }
}

type PersonRow = {
  id: string
  first_name: string
  last_name: string
  employee_number: string | null
  email: string | null
  administrative_status: string
  unit_name: string | null
  building_name: string | null
}

type PersonLookup = {
  lastName: string
  firstName: string
  employeeNumber?: string
  email?: string
}

function toCandidate(row: PersonRow): ImportPersonCandidate {
  return {
    id: row.id,
    fullName: `${row.first_name} ${row.last_name}`,
    employeeNumber: row.employee_number,
    email: row.email,
    unitName: row.unit_name,
    buildingName: row.building_name,
    administrativeStatus: row.administrative_status,
  }
}

const PERSON_SELECT = sql`
  select p.id, p.first_name, p.last_name, p.employee_number, p.email,
    p.administrative_status,
    ou.name as unit_name, b.name as building_name
  from public.personnel p
  left join public.organizational_units ou on ou.id = p.organizational_unit_id
  left join public.buildings b on b.id = p.building_id
`

async function queryPeople(
  db: Executor,
  actor: Actor,
  searchTerm: string,
  loose = false,
): Promise<PersonRow[]> {
  const scope = await loadScope(db, actor)
  const expressions = [
    sql`p.first_name || ' ' || p.last_name`,
    sql`p.last_name || ' ' || p.first_name`,
    sql`p.employee_number`,
    sql`p.email`,
  ]
  const search = loose
    ? looseSearchCondition(expressions, searchTerm)
    : fuzzySearchCondition(expressions, searchTerm)
  const conditions: SQL[] = [
    personnelScopeCondition(
      scope,
      sql`p.building_id`,
      sql`p.organizational_unit_id`,
    ),
  ]
  if (search) conditions.push(search)
  const result = await db.execute(sql`
    ${PERSON_SELECT}
    where ${sql.join(conditions, sql` and `)}
    order by p.first_name, p.last_name, p.id
    limit 100
  `)
  return result.rows as PersonRow[]
}

type Criterion = {
  term: string
  loose?: boolean
  matches: (row: PersonRow) => boolean
}

function criteriaFor(input: PersonLookup): Criterion[] {
  const criteria: Criterion[] = []
  const employeeNumber = input.employeeNumber?.trim()
  if (employeeNumber) {
    criteria.push({
      term: employeeNumber,
      matches: (row) =>
        normalizeLookup(row.employee_number ?? '') ===
        normalizeLookup(employeeNumber),
    })
  }
  const email = input.email?.trim()
  if (email) {
    criteria.push({
      term: email,
      matches: (row) =>
        normalizeLookup(row.email ?? '') === normalizeLookup(email),
    })
  }
  if (input.firstName.trim() && input.lastName.trim()) {
    criteria.push({
      term: `${input.firstName} ${input.lastName}`,
      loose: true,
      matches: (row) =>
        similarPersonNames(
          { firstName: input.firstName, lastName: input.lastName },
          { firstName: row.first_name, lastName: row.last_name },
        ),
    })
  }
  return criteria
}

export async function findPersonCandidates(
  db: Executor,
  actor: Actor,
  input: PersonLookup,
): Promise<ImportPersonCandidate[]> {
  for (const criterion of criteriaFor(input)) {
    const rows = await queryPeople(db, actor, criterion.term, criterion.loose)
    const matches = rows.filter(criterion.matches)
    if (matches.length > 0) return matches.map(toCandidate)
  }
  return []
}
