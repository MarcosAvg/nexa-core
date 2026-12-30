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
  const mutation = useMutation({
    mutationFn: () =>
      item
        ? updateBuilding(item.id, { name, isActive })
        : createBuilding({ name, isActive }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['structure'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success(item ? 'Edificio actualizado' : 'Edificio creado')
      onClose()
    },
  })
  return (
    <Modal open onClose={onClose} title={item ? item.name : 'Nuevo edificio'}>
      <div className="flex flex-col gap-4">
        <FormSection title="Edificio">
          <label htmlFor="building-name" className="text-sm font-medium">
            Nombre
          </label>
          <Input
            id="building-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <div className="flex min-h-11 items-center gap-2 text-sm">
            <Checkbox
              id="building-active"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
            />
            <label htmlFor="building-active">Activo</label>
          </div>
        </FormSection>
      </div>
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
