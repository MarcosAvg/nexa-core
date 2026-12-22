import { ShieldAlert } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

export function AccessDenied() {
  return (
    <Alert variant="destructive">
      <ShieldAlert aria-hidden="true" />
      <AlertTitle>Acceso restringido</AlertTitle>
      <AlertDescription>
        Tu rol no tiene permiso para ver esta sección. Si necesitas acceso,
        solicítalo a un administrador.
      </AlertDescription>
    </Alert>
  )
}
