import { ErrorAlert } from '@/components/shared/error-alert'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import { ButtonGrid } from './button-grid'

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Eliminar',
  isPending,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  isPending: boolean
  error?: unknown
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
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
            disabled={isPending}
            onClick={onConfirm}
          >
            {isPending ? 'Procesando…' : confirmLabel}
          </Button>
        </ButtonGrid>
      }
    >
      <p className="text-sm text-muted-foreground">{message}</p>
      {error ? <ErrorAlert error={error} /> : null}
    </Modal>
  )
}
