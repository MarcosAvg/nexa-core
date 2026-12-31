import type { PersonnelDto } from '../../personnel/service.js'
import type { BuildingDto } from '../../structure/buildings.js'
import type { ImportCatalog } from './catalog.js'

export type PersonAccessPayload = {
  floorAccess: Array<{ mediaTypeId: string; floorIds: string[] }>
  specialAccess: Array<{ mediaTypeId: string; specialAccessIds: string[] }>
}

export type AccessChange = {
  label: string
  added: string[]
  removed: string[]
}

export type AccessEntry = { label: string; value: string }

export type ModificationAccessResult = {
  access: PersonAccessPayload | null
  accessChanges: AccessChange[]
  entries: AccessEntry[]
  errors: string[]
  hasChange: boolean
}

export type SpecialMap = Map<
  string,
  { name: string; buildingId: string; mediaTypeId: string }
>

export type AccessContext = {
  person: PersonnelDto
  catalog: ImportCatalog
  building: BuildingDto
}
