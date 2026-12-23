import { useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { ResolutionNoteField } from '@/components/shared/resolution-note-field'
import { Button } from '@/components/ui/button'
import {
  accessBuildings,
  accessSummary,
  clearBuildingAccess,
  initialActiveBuildingIds,
  initialFloorSelection,
  initialSpecialSelection,
  type AccessBuilding,
  type FloorSelection,
} from '../domain/person-access'
import type {
  PersonAccessOptions,
  PersonAccessPayload,
  Personnel,
} from '../schemas'
import {
  AccessBuildingSection,
  AccessBuildingSelector,
} from './person-access-building'

function summaryLabel(summary: { total: number; buildings: number }) {
  if (summary.total === 0) return 'Sin accesos seleccionados'
  const buildingText =
    summary.buildings === 1 ? '1 edificio' : `${summary.buildings} edificios`
  const locationText =
    summary.total === 1 ? '1 ubicación' : `${summary.total} ubicaciones`
  return `${locationText} en ${buildingText}`
}

function AccessFooter({
  summary,
  pending,
  submitLabel,
  pendingLabel,
  onCancel,
  onSave,
}: {
  summary: { total: number; buildings: number }
  pending: boolean
  submitLabel: string
  pendingLabel: string
  onCancel: () => void
  onSave: () => void
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 flex flex-col gap-2 rounded-b-xl border-t bg-card/95 p-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
      <p aria-live="polite" className="text-xs text-muted-foreground">
        {summaryLabel(summary)}
      </p>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          className="[@media(pointer:coarse)]:min-h-11"
          onClick={onCancel}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          className="[@media(pointer:coarse)]:min-h-11"
          disabled={pending}
          onClick={onSave}
        >
          {pending ? pendingLabel : submitLabel}
        </Button>
      </div>
    </div>
  )
}

type BuildingListProps = {
  options: PersonAccessOptions
  person: Personnel
  buildings: AccessBuilding[]
  active: string[]
  floors: FloorSelection
  specials: string[]
  onToggle: (building: AccessBuilding) => void
  onFloorsChange: (next: FloorSelection) => void
  onSpecialsChange: (next: string[]) => void
}

function ActiveBuildingCards({
  options,
  person,
  buildings,
  floors,
  specials,
  onFloorsChange,
  onSpecialsChange,
}: Omit<BuildingListProps, 'active' | 'onToggle' | 'buildings'> & {
  buildings: AccessBuilding[]
}) {
  return (
    <div className="flex flex-col gap-3">
      {buildings.map((building) => (
        <AccessBuildingSection
          key={building.id}
          options={options}
          building={building}
          floors={floors}
          specials={specials}
          isBase={building.id === person.buildingId}
          onFloorsChange={onFloorsChange}
          onSpecialsChange={onSpecialsChange}
        />
      ))}
    </div>
  )
}

function BuildingList({
  options,
  person,
  buildings,
  active,
  floors,
  specials,
  onToggle,
  onFloorsChange,
  onSpecialsChange,
}: BuildingListProps) {
  if (buildings.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No hay edificios con ubicaciones configurables.
      </p>
    )
  }
  const activeBuildings = buildings.filter((building) =>
    active.includes(building.id),
  )
  return (
    <div className="flex flex-col gap-3">
      <AccessBuildingSelector
        buildings={buildings}
        baseBuildingId={person.buildingId}
        active={active}
        onToggle={onToggle}
      />
      {activeBuildings.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Selecciona un edificio para configurar sus accesos.
        </p>
      ) : (
        <ActiveBuildingCards
          options={options}
          person={person}
          buildings={activeBuildings}
          floors={floors}
          specials={specials}
          onFloorsChange={onFloorsChange}
          onSpecialsChange={onSpecialsChange}
        />
      )}
    </div>
  )
}

function initialFromPayload(payload: PersonAccessPayload): {
  floors: FloorSelection
  specials: string[]
} {
  const floors: FloorSelection = {}
  for (const group of payload.floorAccess) {
    floors[group.mediaTypeId] = [
      ...new Set([...(floors[group.mediaTypeId] ?? []), ...group.floorIds]),
    ]
  }
  return { floors, specials: [...new Set(payload.specialAccessIds)] }
}

function toPayload(
  floors: FloorSelection,
  specials: string[],
): PersonAccessPayload {
  return {
    floorAccess: Object.entries(floors)
      .filter(([, floorIds]) => floorIds.length > 0)
      .map(([mediaTypeId, floorIds]) => ({ mediaTypeId, floorIds })),
    specialAccessIds: specials,
  }
}

function resolveInitialSelection(
  initial: PersonAccessPayload | undefined,
  person: Personnel,
): { floors: FloorSelection; specials: string[] } {
  if (initial) return initialFromPayload(initial)
  return {
    floors: initialFloorSelection(person.floorAccess),
    specials: initialSpecialSelection(person.specialAccesses),
  }
}

type PersonAccessFormProps = {
  options: PersonAccessOptions
  person: Personnel
  initial?: PersonAccessPayload
  pending: boolean
  error: unknown
  submitLabel?: string
  pendingLabel?: string
  note?: string
  onNoteChange?: (value: string) => void
  onCancel: () => void
  onSubmit: (input: PersonAccessPayload) => void
}

export function PersonAccessForm({
  options,
  person,
  initial,
  pending,
  error,
  submitLabel = 'Guardar accesos',
  pendingLabel = 'Guardando…',
  note,
  onNoteChange,
  onCancel,
  onSubmit,
}: PersonAccessFormProps) {
  const selection = resolveInitialSelection(initial, person)
  const [floors, setFloors] = useState<FloorSelection>(selection.floors)
  const [specials, setSpecials] = useState<string[]>(selection.specials)
  const [active, setActive] = useState<string[]>(() =>
    initialActiveBuildingIds(options, floors, specials),
  )
  const buildings = accessBuildings(options)
  const summary = accessSummary(options, floors, specials)

  const toggleBuilding = (building: AccessBuilding) => {
    if (!active.includes(building.id)) {
      setActive((current) => [...current, building.id])
      return
    }
    const cleared = clearBuildingAccess(options, building, floors, specials)
    setFloors(cleared.floors)
    setSpecials(cleared.specials)
    setActive((current) => current.filter((id) => id !== building.id))
  }

  return (
    <div className="flex flex-col gap-2.5">
      <BuildingList
        options={options}
        person={person}
        buildings={buildings}
        active={active}
        floors={floors}
        specials={specials}
        onToggle={toggleBuilding}
        onFloorsChange={setFloors}
        onSpecialsChange={setSpecials}
      />
      {onNoteChange ? (
        <ResolutionNoteField value={note ?? ''} onChange={onNoteChange} />
      ) : null}
      {error ? <ErrorAlert error={error} /> : null}
      <AccessFooter
        summary={summary}
        pending={pending}
        submitLabel={submitLabel}
        pendingLabel={pendingLabel}
        onCancel={onCancel}
        onSave={() => onSubmit(toPayload(floors, specials))}
      />
    </div>
  )
}
