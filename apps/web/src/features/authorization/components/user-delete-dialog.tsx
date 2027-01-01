import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { Modal } from '@/components/shared/modal'
import { ModalFooter } from '@/components/shared/modal-footer'
import { Button } from '@/components/ui/button'
import { deleteUser } from '../api/authorization-api'
import type { User } from '../schemas'

export function UserDeleteDialog({
  user,
  onClose,
}: {
  user: User | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (id: string) => deleteUser(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['authorization', 'users'],
      })
      toast.success('Cuenta eliminada')
      onClose()
    },
  })

  return (
    <Modal open={Boolean(user)} onClose={onClose} title="Eliminar cuenta">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          ¿Eliminar la cuenta <strong>{user?.email}</strong>? Dejará de poder
          iniciar sesión y el correo quedará libre. Si tiene historial, se
          conservará como cuenta eliminada para mantener la auditoría.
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
            onClick={() => user && mutation.mutate(user.id)}
          >
            {mutation.isPending ? 'Eliminando…' : 'Eliminar'}
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  )
}
