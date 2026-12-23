import { ErrorAlert } from '@/components/shared/error-alert'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ButtonGrid } from './button-grid'

export function FormActions({
  error,
  isPending,
  disabled = false,
  submitLabel = 'Guardar',
  pendingLabel = 'Guardando…',
  onCancel,
  className,
}: {
  error?: unknown
  isPending: boolean
  disabled?: boolean
  submitLabel?: string
  pendingLabel?: string
  onCancel: () => void
  className?: string
}) {
  return (
    <>
      {error ? <ErrorAlert error={error} /> : null}
      <ButtonGrid
        columns={2}
        className={cn(
          'sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 rounded-b-xl border-t border-border/60 bg-popover/95 p-4 backdrop-blur',
          className,
        )}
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
          type="submit"
          className="min-h-11"
          disabled={isPending || disabled}
        >
          {isPending ? pendingLabel : submitLabel}
        </Button>
      </ButtonGrid>
    </>
  )
}
