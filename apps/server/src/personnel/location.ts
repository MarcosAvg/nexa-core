import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'
import { AppError } from '../http/errors.js'

export async function assertFloorInBuilding(
  tx: Executor,
  buildingId: string,
  baseFloorId: string,
): Promise<void> {
  const result = await tx.execute(sql`
    select 1 from public.floors
    where id = ${baseFloorId} and building_id = ${buildingId}
    limit 1
  `)
  if (result.rows.length === 0) {
    throw new AppError(
      422,
      'invalid_location',
      'El piso base no pertenece al edificio indicado',
    )
  }
}
