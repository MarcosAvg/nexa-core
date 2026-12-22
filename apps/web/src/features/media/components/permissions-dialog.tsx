import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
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
        <p className="text-sm text-muted-foreground">
          Los permisos son explícitos por nodo con control de acceso, sin
          herencia.
        </p>
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
        <MediaNodeSelector
          nodes={nodes}
          selected={selected}
          onChange={setSelected}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={selected.length === 0 || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? 'Guardando…' : 'Guardar permisos'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
