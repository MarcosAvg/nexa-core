import { Alert, AlertTitle } from '@/components/ui/alert'
import { apiErrorMessage } from '@/lib/api-error'

export function ErrorAlert({
  error,
  fallback = 'No se pudo completar la operación.',
}: {
  error: unknown
  fallback?: string
}) {
  return (
    <Alert variant="destructive">
      <AlertTitle>{apiErrorMessage(error, fallback)}</AlertTitle>
    </Alert>
  )
}
