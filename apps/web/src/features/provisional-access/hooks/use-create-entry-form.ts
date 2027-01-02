import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { createProvisionalEntry } from '../api/provisional-access-api'
import {
  activeBuildings,
  buildingFloors,
  createEntryPayload,
  personLocation,
  resolveBuildingId,
  resolveFloorId,
  type EntryMode,
  type ExternalDetails,
  type LocationValue,
} from '../domain/entry-form'
import type { LookupPerson, ProvisionalOptions } from '../schemas'

function initialExternal(options: ProvisionalOptions): ExternalDetails {
  return {
    firstName: '',
    lastName: '',
    employeeNumber: '',
    organizationalUnitId: options.organizationalUnits[0]?.id ?? '',
  }
}

function isSubmitEnabled(input: {
  mode: EntryMode
  person: LookupPerson | null
  external: ExternalDetails
  location: LocationValue
  reasonId: string
}) {
  if (!input.location.buildingId || !input.location.floorId) return false
  if (!input.reasonId) return false
  if (input.mode === 'internal') return Boolean(input.person)
  return Boolean(
    input.external.firstName.trim() &&
    input.external.lastName.trim() &&
    input.external.organizationalUnitId,
  )
}

function useEntryState(options: ProvisionalOptions) {
  const [mode, setMode] = useState<EntryMode>('internal')
  const [person, setPerson] = useState<LookupPerson | null>(null)
  const [external, setExternal] = useState<ExternalDetails>(() =>
    initialExternal(options),
  )
  const [selectedLocation, setSelectedLocation] = useState<LocationValue>({
    buildingId: '',
    floorId: '',
  })
  const [reasonId, setReasonId] = useState('')
  const [comments, setComments] = useState('')
  const buildings = activeBuildings(options)
  const buildingId = resolveBuildingId(buildings, selectedLocation.buildingId)
  const building = buildings.find((item) => item.id === buildingId)
  const floorId = resolveFloorId(
    buildingFloors(building, selectedLocation.floorId),
    selectedLocation.floorId,
  )
  const location = { buildingId, floorId }
  const reason = reasonId || options.reasons[0]?.id || ''
  function selectPerson(next: LookupPerson | null) {
    setPerson(next)
    if (!next) return
    const located = personLocation(next, options)
    if (located) setSelectedLocation(located)
  }
  const disabled = !isSubmitEnabled({
    mode,
    person,
    external,
    location,
    reasonId: reason,
  })
  return {
    mode,
    setMode,
    person,
    selectPerson,
    external,
    setExternal,
    buildings,
    location,
    setSelectedLocation,
    reasonId: reason,
    setReasonId,
    comments,
    setComments,
    disabled,
  }
}

export function useCreateEntryForm(
  options: ProvisionalOptions,
  onClose: () => void,
) {
  const queryClient = useQueryClient()
  const state = useEntryState(options)
  const mutation = useMutation({
    mutationFn: () =>
      createProvisionalEntry(
        createEntryPayload({
          mode: state.mode,
          person: state.person,
          external: state.external,
          buildingId: state.location.buildingId,
          floorId: state.location.floorId,
          reasonId: state.reasonId,
          comments: state.comments,
        }),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['provisional-access'] })
      toast.success('Registro de acceso provisional creado')
      onClose()
    },
  })
  return { ...state, mutation }
}
