import { sql, type SQL } from 'drizzle-orm'

import { valueIn } from '../db/filters.js'
import { fuzzySearchCondition } from '../db/search.js'
import type { TicketListQuery } from './schemas.js'

type TargetFilters = Pick<
  TicketListQuery,
  'organizationalUnitId' | 'buildingId' | 'baseFloorId'
>

function targetCondition(
  targetColumn: SQL,
  creationKey: string,
  values: string[],
): SQL {
  return sql`(
    (p.id is not null and ${valueIn(targetColumn, values)})
    or (t.type = 'creation'
      and ${valueIn(sql`(t.request_data->>${creationKey})`, values)})
  )`
}

export function ticketSearchCondition(search?: string): SQL | null {
  if (!search) return null
  return fuzzySearchCondition(
    [
      sql`p.first_name || ' ' || p.last_name`,
      sql`u.full_name`,
      sql`m.identifier`,
    ],
    search,
  )
}

export function pushTicketTargetFilters(
  conditions: SQL[],
  query: TargetFilters,
): void {
  if (query.organizationalUnitId?.length) {
    conditions.push(
      targetCondition(
        sql`p.organizational_unit_id`,
        'organizationalUnitId',
        query.organizationalUnitId,
      ),
    )
  }
  if (query.buildingId?.length) {
    conditions.push(
      targetCondition(sql`p.building_id`, 'buildingId', query.buildingId),
    )
  }
  if (query.baseFloorId?.length) {
    conditions.push(
      targetCondition(sql`p.base_floor_id`, 'baseFloorId', query.baseFloorId),
    )
  }
}
