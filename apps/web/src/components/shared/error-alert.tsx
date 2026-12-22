import type { ReactNode } from 'react'

import { Alert, AlertTitle } from '@/components/ui/alert'
import { apiErrorMessage } from '@/lib/api-error'

export function ErrorAlert({
  error,
  fallback = 'No se pudo completar la operación.',
  action,
}: {
  error: unknown
  fallback?: string
  action?: ReactNode
}) {
  return (
    <Alert variant="destructive">
      <div className="flex flex-col gap-2">
        <AlertTitle>{apiErrorMessage(error, fallback)}</AlertTitle>
        {action ? <div>{action}</div> : null}
      </div>
    </Alert>
  )
}
