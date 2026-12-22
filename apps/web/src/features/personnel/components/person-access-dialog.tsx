import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormSection } from '@/components/shared/form-section'
import { LoadingList } from '@/components/shared/loading-list'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  fetchPersonAccessOptions,
  replacePersonAccess,
} from '../api/personnel-api'
import type { PersonAccessOptions, Personnel } from '../schemas'

type FloorSelection = Record<string, string[]>

function initialFloors(person: Personnel): FloorSelection {
  const selection: FloorSelection = {}
  for (const item of person.floorAccess) {
    selection[item.mediaTypeId] = [
      ...(selection[item.mediaTypeId] ?? []),
      item.floorId,
    ]
  }
  return selection
}

function toggleValue(values: string[], id: string, checked: boolean) {
  return checked
    ? [...new Set([...values, id])]
    : values.filter((value) => value !== id)
}

function FloorTypeGroup({
  type,
  options,
  selection,
  onChange,
}: {
  type: PersonAccessOptions['mediaTypes'][number]
  options: PersonAccessOptions
  selection: FloorSelection
  onChange: (next: FloorSelection) => void
}) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3">
      <p className="text-sm font-medium">{type.name}</p>
      {options.buildings
        .filter((building) => type.buildingIds.includes(building.id))
        .map((building) => (
          <div key={building.id} className="flex flex-col gap-1">
            <p className="text-xs font-medium text-muted-foreground">
              {building.name}
            </p>
            <div className="flex flex-wrap gap-2">
              {building.floors.map((floor) => (
                <label
                  key={floor.id}
                  className="flex min-h-11 items-center gap-2 rounded-md border px-2 text-sm"
                >
                  <Checkbox
                    checked={(selection[type.id] ?? []).includes(floor.id)}
                    onChange={(event) =>
                      onChange({
                        ...selection,
                        [type.id]: toggleValue(
                          selection[type.id] ?? [],
                          floor.id,
                          event.target.checked,
                        ),
                      })
                    }
                  />
                  {floor.name}
                </label>
              ))}
            </div>
          </div>
        ))}
    </div>
  )
}

function FloorAccessEditor({
  options,
  selection,
  onChange,
}: {
  options: PersonAccessOptions
  selection: FloorSelection
  onChange: (next: FloorSelection) => void
}) {
  return (
    <FormSection
      title="Pisos por tipo de medio"
      description="Los pisos se habilitan con un medio entregado de su tipo."
    >
      {options.mediaTypes
        .filter((type) => type.hasFloors && type.buildingIds.length > 0)
        .map((type) => (
          <FloorTypeGroup
            key={type.id}
            type={type}
            options={options}
            selection={selection}
            onChange={onChange}
          />
        ))}
    </FormSection>
  )
}

function SpecialAccessEditor({
  options,
  selected,
  onChange,
}: {
  options: PersonAccessOptions
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  return (
    <FormSection title="Accesos especiales">
      {options.buildings.map((building) =>
        building.specialAccesses.length === 0 ? null : (
          <div key={building.id} className="flex flex-col gap-1">
            <p className="text-xs font-medium text-muted-foreground">
              {building.name}
            </p>
            <div className="flex flex-wrap gap-2">
              {building.specialAccesses.map((special) => (
                <label
                  key={special.id}
                  className="flex min-h-11 items-center gap-2 rounded-md border px-2 text-sm"
                >
                  <Checkbox
                    checked={selected.includes(special.id)}
                    onChange={(event) =>
                      onChange(
                        toggleValue(selected, special.id, event.target.checked),
                      )
                    }
                  />
                  {special.name}
                </label>
              ))}
            </div>
          </div>
        ),
      )}
    </FormSection>
  )
}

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

function AccessDialogFooter({
  pending,
  disabled,
  onCancel,
  onSave,
}: {
  pending: boolean
  disabled: boolean
  onCancel: () => void
  onSave: () => void
}) {
  return (
    <div className="flex justify-end gap-2">
      <Button type="button" variant="outline" onClick={onCancel}>
        Cancelar
      </Button>
      <Button type="button" disabled={pending || disabled} onClick={onSave}>
        {pending ? 'Guardando…' : 'Guardar accesos'}
      </Button>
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
  const [floors, setFloors] = useState<FloorSelection>(() =>
    initialFloors(person),
  )
  const [specials, setSpecials] = useState(
    person.specialAccesses.map((item) => item.specialAccessId),
  )
  const mutation = useSaveAccess(person, floors, specials, onClose)
  return (
    <Modal open onClose={onClose} title="Accesos autorizados">
      <div className="flex max-h-[70dvh] flex-col gap-4 overflow-y-auto pr-1">
        {query.error ? <ErrorAlert error={query.error} /> : null}
        {query.isLoading ? <LoadingList rows={3} /> : null}
        {query.data ? (
          <>
            <FloorAccessEditor
              options={query.data}
              selection={floors}
              onChange={setFloors}
            />
            <SpecialAccessEditor
              options={query.data}
              selected={specials}
              onChange={setSpecials}
            />
          </>
        ) : null}
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
        <AccessDialogFooter
          pending={mutation.isPending}
          disabled={!query.data}
          onCancel={onClose}
          onSave={() => mutation.mutate()}
        />
      </div>
    </Modal>
  )
}
