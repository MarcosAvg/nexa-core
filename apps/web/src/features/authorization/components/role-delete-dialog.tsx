import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ButtonGrid } from '@/components/shared/button-grid'
import { ErrorAlert } from '@/components/shared/error-alert'
import { Modal } from '@/components/shared/modal'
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
    <Modal
      open={Boolean(role)}
      onClose={onClose}
      title="Eliminar rol"
      size="sm"
      footer={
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
            variant="destructive"
            className="min-h-11"
            disabled={mutation.isPending}
            onClick={() => role && mutation.mutate(role.id)}
          >
            {mutation.isPending ? 'Eliminando…' : 'Eliminar'}
          </Button>
        </ButtonGrid>
      }
    >
      <p className="text-sm text-muted-foreground">
        ¿Eliminar el rol <strong>{role?.name}</strong>? Esta acción no se puede
        deshacer; si tiene cuentas asignadas, el servidor lo impedirá.
      </p>
      {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
    </Modal>
  )
}
