import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope, personnelScopeCondition } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { looseSearchCondition } from '../db/search.js'
import { loadAccessSummaries } from './access-situation.js'
import { normalizePersonName, similarPersonNames } from './name-match.js'
import { PERSONNEL_SELECT, type PersonnelRow } from './repository.js'
import { toDto, type PersonnelDto } from './service.js'

export type DuplicatePersonnelInput = {
  firstName: string
  lastName: string
}

export async function findPersonnelDuplicates(
  db: Database,
  actor: Actor,
  input: DuplicatePersonnelInput,
): Promise<PersonnelDto[]> {
  const firstName = normalizePersonName(input.firstName)
  const lastName = normalizePersonName(input.lastName)
  if (!firstName || !lastName) return []
  const scope = await loadScope(db, actor)
  const conditions = [
    personnelScopeCondition(
      scope,
      sql`p.building_id`,
      sql`p.organizational_unit_id`,
    ),
    looseSearchCondition([sql`p.first_name`], firstName),
    looseSearchCondition([sql`p.last_name`], lastName),
  ].filter((condition): condition is NonNullable<typeof condition> =>
    Boolean(condition),
  )
  const rows = await db.execute(sql`
    ${PERSONNEL_SELECT}
    where ${sql.join(conditions, sql` and `)}
    order by p.first_name, p.last_name, p.id
    limit 100
  `)
  const matches = (rows.rows as PersonnelRow[]).filter((row) =>
    similarPersonNames(
      { firstName: input.firstName, lastName: input.lastName },
      { firstName: row.first_name, lastName: row.last_name },
    ),
  )
  const summaries = await loadAccessSummaries(
    db,
    matches.map((row) => row.id),
  )
  return matches.map((row) => toDto(row, summaries.get(row.id)))
}
