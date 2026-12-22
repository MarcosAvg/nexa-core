import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import { AccessNodeSelector, type LocationNode } from '@/features/structure'
import { replacePersonAccess } from '../api/personnel-api'
import type { Personnel } from '../schemas'

function AccessDialogFooter({
  pending,
  onCancel,
  onConfirm,
}: {
  pending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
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
        onClick={onConfirm}
      >
        {pending ? 'Guardando…' : 'Guardar accesos'}
      </Button>
    </div>
  )
}

export function PersonAccessDialog({
  person,
  nodes,
  onClose,
}: {
  person: Personnel
  nodes: LocationNode[]
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState(person.authorizedAccessNodeIds)
  const mutation = useMutation({
    mutationFn: () => replacePersonAccess(person.id, selected),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      toast.success('Accesos autorizados actualizados')
      onClose()
    },
  })
  return (
    <Modal open onClose={onClose} title="Accesos autorizados">
      <div className="flex flex-col gap-4">
        <FormSection
          title="Perfil de acceso"
          description="Estos accesos se habilitan con los medios entregados cuyo tipo los permita."
        >
          <AccessNodeSelector
            nodes={nodes}
            selected={selected}
            onChange={setSelected}
          />
        </FormSection>
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
        <AccessDialogFooter
          pending={mutation.isPending}
          onCancel={onClose}
          onConfirm={() => mutation.mutate()}
        />
      </div>
    </Modal>
  )
}
