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
import {
  createFloor,
  createSpecialAccess,
  updateFloor,
  updateSpecialAccess,
} from '../api/structure-api'
import type { Floor, SpecialAccess } from '../schemas'

type ChildKind = 'floor' | 'special'

function useSaveChild(
  kind: ChildKind,
  item: Floor | SpecialAccess | null,
  payload: { buildingId: string; name: string; isActive: boolean },
  onClose: () => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => {
      if (kind === 'floor') {
        return item ? updateFloor(item.id, payload) : createFloor(payload)
      }
      return item
        ? updateSpecialAccess(item.id, payload)
        : createSpecialAccess(payload)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['structure'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success(item ? 'Registro actualizado' : 'Registro creado')
      onClose()
    },
  })
}

function ChildFooter({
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

export function StructureChildForm({
  kind,
  buildingId,
  item,
  onClose,
}: {
  kind: ChildKind
  buildingId: string
  item: Floor | SpecialAccess | null
  onClose: () => void
}) {
  const [name, setName] = useState(item?.name ?? '')
  const [isActive, setIsActive] = useState(item?.isActive ?? true)
  const mutation = useSaveChild(
    kind,
    item,
    { buildingId, name, isActive },
    onClose,
  )
  const label = kind === 'floor' ? 'Piso' : 'Acceso especial'
  return (
    <Modal
      open
      onClose={onClose}
      title={item ? item.name : `Nuevo ${label}`}
      footer={
        <ChildFooter
          isPending={mutation.isPending}
          canSave={Boolean(name.trim())}
          onSave={() => mutation.mutate()}
          onClose={onClose}
        />
      }
    >
      <div className="flex flex-col gap-4">
        <FormSection title={label}>
          <label htmlFor="child-name" className="text-sm font-medium">
            Nombre
          </label>
          <Input
            id="child-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <div className="flex min-h-11 items-center gap-2 text-sm">
            <Checkbox
              id="child-active"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
            />
            <label htmlFor="child-active">Activo</label>
          </div>
        </FormSection>
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
      </div>
    </Modal>
  )
}
