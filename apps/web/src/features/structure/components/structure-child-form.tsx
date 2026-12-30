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
    <Modal open onClose={onClose} title={item ? item.name : `Nuevo ${label}`}>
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
      </div>
      <ModalFooter>
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={!name.trim() || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? 'Guardando…' : 'Guardar'}
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  )
}
