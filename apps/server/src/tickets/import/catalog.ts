import type { Actor } from '../../auth/authorization.js'
import type { Database } from '../../db/client.js'
import { listMediaTypes, type MediaTypeDto } from '../../media/types.js'
import { listBuildings, type BuildingDto } from '../../structure/buildings.js'
import { listOrgUnits, type OrgUnitDto } from '../../structure/organization.js'
import { listSchedules, type ScheduleDto } from '../../structure/schedules.js'

export type ImportCatalog = {
  units: OrgUnitDto[]
  buildings: BuildingDto[]
  schedules: ScheduleDto[]
  mediaTypes: MediaTypeDto[]
}

export async function loadImportCatalog(
  db: Database,
  actor: Actor,
  mediaTypeIds?: string[],
): Promise<ImportCatalog> {
  const [units, buildings, schedules, mediaTypes] = await Promise.all([
    listOrgUnits(db, actor),
    listBuildings(db, actor),
    listSchedules(db),
    listMediaTypes(db, actor),
  ])
  const selected =
    mediaTypeIds && mediaTypeIds.length > 0 ? new Set(mediaTypeIds) : null
  return {
    units: units.filter((unit) => unit.isActive),
    buildings: buildings
      .filter((building) => building.isActive)
      .map((building) => ({
        ...building,
        floors: building.floors.filter((floor) => floor.isActive),
        specialAccesses: building.specialAccesses.filter(
          (special) => special.isActive,
        ),
      })),
    schedules,
    mediaTypes: mediaTypes.filter(
      (type) => type.isActive && (!selected || selected.has(type.id)),
    ),
  }
}
