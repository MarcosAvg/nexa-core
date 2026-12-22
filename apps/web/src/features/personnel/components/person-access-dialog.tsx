import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import {
  fetchPersonAccessOptions,
  replacePersonAccess,
} from '../api/personnel-api'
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
import type { PersonAccessOptions, Personnel } from '../schemas'
import {
  AccessBuildingSection,
  AccessBuildingSelector,
} from './person-access-building'

function useSaveAccess(
  person: Personnel,
  floors: FloorSelection,
  specials: string[],
  onClose: () => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      replacePersonAccess(
        person.id,
        Object.entries(floors).map(([mediaTypeId, floorIds]) => ({
          mediaTypeId,
          floorIds,
        })),
        specials,
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      toast.success('Accesos autorizados actualizados')
      onClose()
    },
  })
}

function summaryLabel(summary: { total: number; buildings: number }) {
  if (summary.total === 0) return 'Sin accesos seleccionados'
  const buildingText =
    summary.buildings === 1 ? '1 edificio' : `${summary.buildings} edificios`
  const locationText =
    summary.total === 1 ? '1 ubicación' : `${summary.total} ubicaciones`
  return `${locationText} en ${buildingText}`
}

function AccessDialogFooter({
  summary,
  pending,
  onCancel,
  onSave,
}: {
  summary: { total: number; buildings: number }
  pending: boolean
  onCancel: () => void
  onSave: () => void
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 flex flex-col gap-3 rounded-b-xl border-t bg-card/95 p-4 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {summaryLabel(summary)}
      </p>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={onCancel}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          className="min-h-11"
          disabled={pending}
          onClick={onSave}
        >
          {pending ? 'Guardando…' : 'Guardar accesos'}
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
        options={options}
        buildings={buildings}
        baseBuildingId={person.buildingId}
        active={active}
        floors={floors}
        specials={specials}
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

function AccessDialogContent({
  options,
  person,
  onClose,
}: {
  options: PersonAccessOptions
  person: Personnel
  onClose: () => void
}) {
  const [floors, setFloors] = useState<FloorSelection>(() =>
    initialFloorSelection(person.floorAccess),
  )
  const [specials, setSpecials] = useState(() =>
    initialSpecialSelection(person.specialAccesses),
  )
  const [active, setActive] = useState<string[]>(() =>
    initialActiveBuildingIds(options, floors, specials),
  )
  const mutation = useSaveAccess(person, floors, specials, onClose)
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
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Marca los edificios con acceso y elige sus ubicaciones.
      </p>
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
      {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
      <AccessDialogFooter
        summary={summary}
        pending={mutation.isPending}
        onCancel={onClose}
        onSave={() => mutation.mutate()}
      />
    </div>
  )
}

export function PersonAccessDialog({
  person,
  onClose,
}: {
  person: Personnel
  onClose: () => void
}) {
  const query = useQuery({
    queryKey: ['personnel', 'access-options'],
    queryFn: fetchPersonAccessOptions,
  })
  return (
    <Modal
      open
      onClose={onClose}
      title="Accesos autorizados"
      className="max-w-3xl"
    >
      {query.error ? <ErrorAlert error={query.error} /> : null}
      {query.isLoading ? <LoadingList rows={3} /> : null}
      {query.data ? (
        <AccessDialogContent
          options={query.data}
          person={person}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  )
}
