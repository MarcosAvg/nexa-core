import { ButtonGrid } from '@/components/shared/button-grid'
import { ErrorAlert } from '@/components/shared/error-alert'
import { ModalFooter } from '@/components/shared/modal-footer'
import { Button } from '@/components/ui/button'

export function ResponsivaFooter({
  error,
  disabled,
  pending,
  submitLabel,
  pendingLabel,
  onCancel,
  onSubmit,
}: {
  error: unknown
  disabled: boolean
  pending: boolean
  submitLabel: string
  pendingLabel: string
  onCancel: () => void
  onSubmit: () => void
}) {
  return (
    <ModalFooter>
      {error ? <ErrorAlert error={error} /> : null}
      <ButtonGrid columns={2} className="w-full lg:justify-end">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={onCancel}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          className="min-h-11"
          disabled={disabled || pending}
          onClick={onSubmit}
        >
          {pending ? pendingLabel : submitLabel}
        </Button>
      </ButtonGrid>
    </ModalFooter>
  )
}
