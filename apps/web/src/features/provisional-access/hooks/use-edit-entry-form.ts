import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { updateProvisionalEntry } from '../api/provisional-access-api'
import {
  buildingFloors,
  editableBuildings,
  resolveBuildingId,
  resolveFloorId,
  updateEntryPayload,
  type ExternalDetails,
  type LocationValue,
} from '../domain/entry-form'
import type { ProvisionalEntry, ProvisionalOptions } from '../schemas'

function reasonOptions(
  entry: ProvisionalEntry,
  options: ProvisionalOptions,
): ProvisionalOptions['reasons'] {
  if (options.reasons.some((reason) => reason.id === entry.reasonId)) {
    return options.reasons
  }
  return [
    { id: entry.reasonId, name: entry.reasonName, sortOrder: null },
    ...options.reasons,
  ]
}

function initialExternal(entry: ProvisionalEntry): ExternalDetails {
  return {
    firstName: entry.firstName,
    lastName: entry.lastName,
    employeeNumber: entry.employeeNumber ?? '',
    organizationalUnitId: entry.organizationalUnitId,
  }
}

function resolvedLocation(
  entry: ProvisionalEntry,
  options: ProvisionalOptions,
  selected: LocationValue,
): LocationValue {
  const buildings = editableBuildings(options, entry.buildingId)
  const buildingId = resolveBuildingId(buildings, selected.buildingId)
  const building = buildings.find((item) => item.id === buildingId)
  const floors = buildingFloors(building, entry.floorId)
  return {
    buildingId,
    floorId: resolveFloorId(floors, selected.floorId),
  }
}

function isValid(input: {
  entry: ProvisionalEntry
  location: LocationValue
  reasonId: string
  external: ExternalDetails
}) {
  if (!input.location.buildingId || !input.location.floorId) return false
  if (!input.reasonId) return false
  if (input.entry.personId !== null) return true
  return Boolean(
    input.external.firstName.trim() &&
    input.external.lastName.trim() &&
    input.external.organizationalUnitId,
  )
}

export function useEditEntryForm(
  entry: ProvisionalEntry,
  options: ProvisionalOptions,
  onClose: () => void,
) {
  const queryClient = useQueryClient()
  const [reasonId, setReasonId] = useState(entry.reasonId)
  const [comments, setComments] = useState(entry.comments ?? '')
  const [selectedLocation, setLocation] = useState<LocationValue>({
    buildingId: entry.buildingId,
    floorId: entry.floorId ?? '',
  })
  const [external, setExternal] = useState<ExternalDetails>(() =>
    initialExternal(entry),
  )
  const location = resolvedLocation(entry, options, selectedLocation)
  const mutation = useMutation({
    mutationFn: () =>
      updateProvisionalEntry(
        entry.id,
        updateEntryPayload({
          entry,
          buildingId: location.buildingId,
          floorId: location.floorId,
          reasonId,
          comments,
          external,
        }),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['provisional-access'] })
      toast.success('Registro actualizado')
      onClose()
    },
  })
  return {
    reasons: reasonOptions(entry, options),
    location,
    setLocation,
    external,
    setExternal,
    reasonId,
    setReasonId,
    comments,
    setComments,
    mutation,
    disabled: !isValid({ entry, location, reasonId, external }),
  }
}
