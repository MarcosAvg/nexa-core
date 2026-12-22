import { ErrorAlert } from '@/components/shared/error-alert'
import { Button } from '@/components/ui/button'

export function RetryAlert({
  error,
  onRetry,
}: {
  error: unknown
  onRetry: () => void
}) {
  if (!error) return null
  return (
    <ErrorAlert
      error={error}
      action={
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11"
          onClick={onRetry}
        >
          Reintentar
        </Button>
      }
    />
  )
}
