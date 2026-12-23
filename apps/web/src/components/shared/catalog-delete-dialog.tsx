import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'

export function CatalogDeleteDialog<T extends { id: string; name: string }>({
  item,
  deleteItem,
  onSaved,
  onClose,
}: {
  item: T
  deleteItem: (id: string) => Promise<void>
  onSaved: () => Promise<void>
  onClose: () => void
}) {
  const mutation = useMutation({
    mutationFn: () => deleteItem(item.id),
    onSuccess: async () => {
      await onSaved()
      toast.success('Registro eliminado')
      onClose()
    },
  })
  return (
    <ConfirmDialog
      open
      title="Eliminar registro"
      message={`¿Eliminar "${item.name}"? Si está en uso, el servidor lo impedirá.`}
      isPending={mutation.isPending}
      error={mutation.error}
      onConfirm={() => mutation.mutate()}
      onClose={onClose}
    />
  )
}
