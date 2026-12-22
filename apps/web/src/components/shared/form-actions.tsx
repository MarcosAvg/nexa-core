import { ErrorAlert } from '@/components/shared/error-alert'
import { Button } from '@/components/ui/button'

export function FormActions({
  error,
  isPending,
  submitLabel = 'Guardar',
  onCancel,
}: {
  error?: unknown
  isPending: boolean
  submitLabel?: string
  onCancel: () => void
}) {
  return (
    <>
      {error ? <ErrorAlert error={error} /> : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Guardando…' : submitLabel}
        </Button>
      </div>
    </>
  )
}
