import { useState } from 'react'

import {
  accessBuildings,
  accessPayloadToSelections,
  accessSelectionsToPayload,
  clearBuildingAccess,
  initialActiveBuildingIds,
  type AccessBuilding,
  type FloorSelection,
  type SpecialSelection,
} from '../domain/person-access'
import type { PersonAccessOptions, PersonAccessPayload } from '../schemas'
import {
  AccessBuildingSection,
  AccessBuildingSelector,
} from './person-access-building'

type SelectorProps = {
  options: PersonAccessOptions
  baseBuildingId: string
  value: PersonAccessPayload
  onChange: (next: PersonAccessPayload) => void
}

function ActiveBuildings({
  options,
  baseBuildingId,
  buildings,
  floors,
  specials,
  onChange,
}: {
  options: PersonAccessOptions
  baseBuildingId: string
  buildings: AccessBuilding[]
  floors: FloorSelection
  specials: SpecialSelection
  onChange: (floors: FloorSelection, specials: SpecialSelection) => void
}) {
  if (buildings.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Selecciona un edificio para configurar sus accesos.
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {buildings.map((building) => (
        <AccessBuildingSection
          key={building.id}
          options={options}
          building={building}
          floors={floors}
          specials={specials}
          isBase={building.id === baseBuildingId}
          onFloorsChange={(next) => onChange(next, specials)}
          onSpecialsChange={(next) => onChange(floors, next)}
        />
      ))}
    </div>
  )
}

export function PersonAccessSelector({
  options,
  baseBuildingId,
  value,
  onChange,
}: SelectorProps) {
  const { floors, specials } = accessPayloadToSelections(value)
  const [expanded, setExpanded] = useState<string[]>([])
  const buildings = accessBuildings(options)
  const selected = initialActiveBuildingIds(options, floors, specials)
  const active = [...new Set([...expanded, ...selected])]

  const update = (
    nextFloors: FloorSelection,
    nextSpecials: SpecialSelection,
  ) => {
    onChange(accessSelectionsToPayload(nextFloors, nextSpecials))
  }

  const toggleBuilding = (building: AccessBuilding) => {
    if (!active.includes(building.id)) {
      setExpanded((current) => [...current, building.id])
      return
    }
    const cleared = clearBuildingAccess(options, building, floors, specials)
    setExpanded((current) => current.filter((id) => id !== building.id))
    update(cleared.floors, cleared.specials)
  }

  if (buildings.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No hay edificios con ubicaciones configurables.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <AccessBuildingSelector
        buildings={buildings}
        baseBuildingId={baseBuildingId}
        active={active}
        onToggle={toggleBuilding}
      />
      <ActiveBuildings
        options={options}
        baseBuildingId={baseBuildingId}
        buildings={buildings.filter((building) => active.includes(building.id))}
        floors={floors}
        specials={specials}
        onChange={update}
      />
    </div>
  )
}
