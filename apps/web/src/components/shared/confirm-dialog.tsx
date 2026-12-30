import type { ReactNode } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { Modal } from '@/components/shared/modal'
import { ModalFooter } from '@/components/shared/modal-footer'
import { Button } from '@/components/ui/button'

export type ConfirmTone = 'default' | 'warning' | 'destructive' | 'success'

function confirmVariant(tone: ConfirmTone) {
  if (tone === 'default') return 'default'
  return tone
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Eliminar',
  cancelLabel = 'Cancelar',
  pendingLabel = 'Procesando…',
  tone = 'destructive',
  children,
  isPending,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  pendingLabel?: string
  tone?: ConfirmTone
  children?: ReactNode
  isPending: boolean
  error?: unknown
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">{message}</p>
        {children}
      </div>
      <ModalFooter>
        {error ? <ErrorAlert error={error} /> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={confirmVariant(tone)}
            disabled={isPending}
            onClick={onConfirm}
          >
            {isPending ? pendingLabel : confirmLabel}
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  )
}
