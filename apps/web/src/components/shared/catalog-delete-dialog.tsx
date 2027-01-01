import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'

export function CatalogDeleteDialog<T extends { id: string; name: string }>({
  item,
  title = 'Eliminar registro',
  successMessage = 'Registro eliminado',
  deleteItem,
  onSaved,
  onClose,
}: {
  item: T
  title?: string
  successMessage?: string
  deleteItem: (id: string) => Promise<void>
  onSaved: () => Promise<void>
  onClose: () => void
}) {
  const mutation = useMutation({
    mutationFn: () => deleteItem(item.id),
    onSuccess: async () => {
      await onSaved()
      toast.success(successMessage)
      onClose()
    },
  })
  return (
    <ConfirmDialog
      open
      title={title}
      message={`¿Eliminar "${item.name}"? Si está en uso, no se podrá eliminar.`}
      isPending={mutation.isPending}
      error={mutation.error}
      onConfirm={() => mutation.mutate()}
      onClose={onClose}
    />
  )
}
