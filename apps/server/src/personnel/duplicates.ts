import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import { loadScope, personnelInScope } from '../authorization/scope.js'
import type { Database } from '../db/client.js'
import { looseSearchCondition } from '../db/search.js'
import { loadAccessSummaries } from './access-situation.js'
import { normalizePersonName, similarPersonNames } from './name-match.js'
import {
  PERSONNEL_SELECT,
  personScopeTarget,
  type PersonnelRow,
} from './repository.js'

export type DuplicatePersonnelInput = {
  firstName: string
  lastName: string
}

export type DuplicateCandidateDto = {
  id: string
  firstName: string
  lastName: string
  employeeNumber: string | null
  organizationalUnitId: string
  buildingId: string
  inScope: boolean
  mediaTypeNames: string[]
}

export async function findPersonnelDuplicates(
  db: Database,
  actor: Actor,
  input: DuplicatePersonnelInput,
): Promise<DuplicateCandidateDto[]> {
  const firstName = normalizePersonName(input.firstName)
  const lastName = normalizePersonName(input.lastName)
  if (!firstName || !lastName) return []
  const scope = await loadScope(db, actor)
  const conditions = [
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
  const visibleRows = matches.filter((row) =>
    personnelInScope(scope, personScopeTarget(row)),
  )
  const summaries = await loadAccessSummaries(
    db,
    visibleRows.map((row) => row.id),
  )
  const visibleIds = new Set(visibleRows.map((row) => row.id))
  return matches.map((row) => {
    const inScope = visibleIds.has(row.id)
    const mediaTypeNames = inScope
      ? [
          ...new Set(
            (summaries.get(row.id)?.media ?? []).map(
              (item) => item.mediaTypeName,
            ),
          ),
        ]
      : []
    return {
      id: row.id,
      firstName: row.first_name,
      lastName: row.last_name,
      employeeNumber: row.employee_number,
      organizationalUnitId: row.organizational_unit_id,
      buildingId: row.building_id,
      inScope,
      mediaTypeNames,
    }
  })
}
