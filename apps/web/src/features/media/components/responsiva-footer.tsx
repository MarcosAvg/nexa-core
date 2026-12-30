import { ButtonGrid } from '@/components/shared/button-grid'
import { ErrorAlert } from '@/components/shared/error-alert'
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
    <>
      {error ? <ErrorAlert error={error} /> : null}
      <ButtonGrid
        columns={2}
        className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 rounded-b-xl border-t border-border/60 bg-popover/95 p-4 backdrop-blur lg:justify-end"
      >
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
    </>
  )
}
