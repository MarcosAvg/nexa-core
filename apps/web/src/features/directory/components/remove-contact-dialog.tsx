import { ConfirmDialog } from '@/components/shared/confirm-dialog'

import { contactFullName } from '../domain/contact'
import type { DirectoryContact } from '../schemas'

export function RemoveContactDialog({
  target,
  isPending,
  error,
  onConfirm,
  onClose,
}: {
  target: DirectoryContact | null
  isPending: boolean
  error: unknown
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <ConfirmDialog
      open={target !== null}
      title="Quitar del directorio"
      message={
        target
          ? `¿Quitar a ${contactFullName(target)} del directorio de contactos?`
          : ''
      }
      confirmLabel="Quitar"
      isPending={isPending}
      error={error}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  )
}
