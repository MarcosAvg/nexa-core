import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { Modal } from '@/components/shared/modal'
import { ModalFooter } from '@/components/shared/modal-footer'
import { Button } from '@/components/ui/button'
import { authorizationKeys } from '@/lib/query-keys'
import { deleteRole } from '../api/authorization-api'
import type { Role } from '../schemas'

export function RoleDeleteDialog({
  role,
  onClose,
}: {
  role: Role | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (id: string) => deleteRole(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authorizationKeys.roles })
      toast.success('Rol eliminado')
      onClose()
    },
  })

  return (
    <Modal open={Boolean(role)} onClose={onClose} title="Eliminar rol">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          ¿Eliminar el rol <strong>{role?.name}</strong>? Esta acción no se
          puede deshacer. Si hay cuentas asignadas a este rol, no se podrá
          eliminar.
        </p>
      </div>
      <ModalFooter>
        {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={mutation.isPending}
            onClick={() => role && mutation.mutate(role.id)}
          >
            {mutation.isPending ? 'Eliminando…' : 'Eliminar'}
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  )
}
