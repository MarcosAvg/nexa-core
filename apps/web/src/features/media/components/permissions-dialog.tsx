import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { ButtonGrid } from '@/components/shared/button-grid'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import type { LocationNode } from '@/features/structure'
import { replaceMediaPermissions } from '../api/media-api'
import type { Media } from '../schemas'
import { MediaNodeSelector } from './media-node-selector'

export function PermissionsDialog({
  media,
  nodes,
  onClose,
}: {
  media: Media
  nodes: LocationNode[]
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<string[]>(media.permissionNodeIds)
  const mutation = useMutation({
    mutationFn: () => replaceMediaPermissions(media.id, selected),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      toast.success('Permisos actualizados')
      onClose()
    },
  })
  return (
    <Modal open onClose={onClose} title="Permisos de acceso del medio">
      <div className="flex flex-col gap-4">
        <FormSection
          title="Permisos por nodo"
          description="Los permisos son explícitos por nodo con control de acceso, sin herencia."
        >
          <MediaNodeSelector
            nodes={nodes}
            selected={selected}
            onChange={setSelected}
          />
        </FormSection>
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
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
            disabled={selected.length === 0 || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? 'Guardando…' : 'Guardar permisos'}
          </Button>
        </ButtonGrid>
      </div>
    </Modal>
  )
}
