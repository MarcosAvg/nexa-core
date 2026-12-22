import { ErrorAlert } from '@/components/shared/error-alert'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ButtonGrid } from './button-grid'

export function FormActions({
  error,
  isPending,
  submitLabel = 'Guardar',
  onCancel,
  className,
}: {
  error?: unknown
  isPending: boolean
  submitLabel?: string
  onCancel: () => void
  className?: string
}) {
  return (
    <>
      {error ? <ErrorAlert error={error} /> : null}
      <ButtonGrid
        columns={2}
        className={cn(
          'sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 rounded-b-2xl border-t bg-muted/30 p-4 backdrop-blur sm:-mx-5 sm:-mb-5 sm:p-5',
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
        <Button type="submit" className="min-h-11" disabled={isPending}>
          {isPending ? 'Guardando…' : submitLabel}
        </Button>
      </ButtonGrid>
    </>
  )
}
