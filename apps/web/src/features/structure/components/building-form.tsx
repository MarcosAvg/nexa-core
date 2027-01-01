import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { ModalFooter } from '@/components/shared/modal-footer'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { createBuilding, updateBuilding } from '../api/structure-api'
import type { Building } from '../schemas'
import { BuildingReferenceMediaField } from './building-reference-media-field'

function BuildingFooter({
  error,
  disabled,
  pending,
  onClose,
  onSave,
}: {
  error: unknown
  disabled: boolean
  pending: boolean
  onClose: () => void
  onSave: () => void
}) {
  return (
    <ModalFooter>
      {error ? <ErrorAlert error={error} /> : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="button" disabled={disabled || pending} onClick={onSave}>
          {pending ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </ModalFooter>
  )
}

function BuildingFields({
  name,
  setName,
  isActive,
  setIsActive,
  item,
  referenceMediaTypeIds,
  setReferenceMediaTypeIds,
}: {
  name: string
  setName: (value: string) => void
  isActive: boolean
  setIsActive: (value: boolean) => void
  item: Building | null
  referenceMediaTypeIds: string[]
  setReferenceMediaTypeIds: (value: string[]) => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <FormSection title="Datos del edificio">
        <label htmlFor="building-name" className="text-sm font-medium">
          Nombre del edificio
        </label>
        <Input
          id="building-name"
          placeholder="Ej. Torre Norte"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <div className="flex min-h-11 items-center gap-2 text-sm">
          <Checkbox
            id="building-active"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
          />
          <label htmlFor="building-active">Edificio activo</label>
        </div>
      </FormSection>
      {item ? (
        <FormSection title="Acceso provisional">
          <BuildingReferenceMediaField
            buildingId={item.id}
            value={referenceMediaTypeIds}
            onChange={setReferenceMediaTypeIds}
          />
        </FormSection>
      ) : null}
    </div>
  )
}

export function BuildingForm({
  item,
  onClose,
}: {
  item: Building | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [name, setName] = useState(item?.name ?? '')
  const [isActive, setIsActive] = useState(item?.isActive ?? true)
  const [referenceMediaTypeIds, setReferenceMediaTypeIds] = useState(
    item?.referenceMediaTypeIds ?? [],
  )
  const mutation = useMutation({
    mutationFn: () =>
      item
        ? updateBuilding(item.id, { name, isActive, referenceMediaTypeIds })
        : createBuilding({ name, isActive }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['structure'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success(item ? 'Edificio actualizado' : 'Edificio creado')
      onClose()
    },
  })
  return (
    <Modal
      open
      onClose={onClose}
      title={item ? item.name : 'Nuevo edificio'}
      description="Los edificios agrupan sus propios pisos y accesos especiales."
    >
      <BuildingFields
        name={name}
        setName={setName}
        isActive={isActive}
        setIsActive={setIsActive}
        item={item}
        referenceMediaTypeIds={referenceMediaTypeIds}
        setReferenceMediaTypeIds={setReferenceMediaTypeIds}
      />
      <BuildingFooter
        error={mutation.error}
        disabled={!name.trim()}
        pending={mutation.isPending}
        onClose={onClose}
        onSave={() => mutation.mutate()}
      />
    </Modal>
  )
}
