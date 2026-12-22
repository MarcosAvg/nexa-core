import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ButtonGrid } from '@/components/shared/button-grid'
import { ErrorAlert } from '@/components/shared/error-alert'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { createBuilding, updateBuilding } from '../api/structure-api'
import type { Building } from '../schemas'

function BuildingFooter({
  isPending,
  canSave,
  onSave,
  onClose,
}: {
  isPending: boolean
  canSave: boolean
  onSave: () => void
  onClose: () => void
}) {
  return (
    <ButtonGrid columns={2} className="lg:justify-end">
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        onClick={onClose}
      >
        Cancelar
      </Button>
      <Button
        type="button"
        className="min-h-11"
        disabled={!canSave || isPending}
        onClick={onSave}
      >
        {isPending ? 'Guardando…' : 'Guardar'}
      </Button>
    </ButtonGrid>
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
    <Modal
      open
      onClose={onClose}
      title={item ? item.name : 'Nuevo edificio'}
      footer={
        <BuildingFooter
          isPending={mutation.isPending}
          canSave={Boolean(name.trim())}
          onSave={() => mutation.mutate()}
          onClose={onClose}
        />
      }
    >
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
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
      </div>
    </Modal>
  )
}
