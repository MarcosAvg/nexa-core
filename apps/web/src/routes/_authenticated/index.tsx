import { createFileRoute } from '@tanstack/react-router'

import { PageHeader } from '@/components/shared/page-header'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useAuth } from '@/features/auth'

export const Route = createFileRoute('/_authenticated/')({
  component: HomePage,
})

function HomePage() {
  const { user } = useAuth()

  return (
    <>
      <PageHeader
        title={`Hola, ${user?.fullName}`}
        description="Panel principal de la instancia de Nexa."
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Sesión actual</CardTitle>
            <CardDescription>
              Tu acceso está delimitado por tu rol y por el alcance configurado
              para tu cuenta.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            <p>
              Rol:{' '}
              <span className="font-medium text-foreground">
                {user?.roleName ?? 'Sin rol'}
              </span>
            </p>
            <p>
              Alcance:{' '}
              <span className="font-medium text-foreground">
                {user?.hasGlobalScope ? 'Global' : 'Configurado por usuario'}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Accesos rápidos</CardTitle>
            <CardDescription>
              Usa la navegación lateral para entrar a los módulos habilitados
              para tu rol.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Los módulos sin permiso no se muestran en la navegación; el servidor
            vuelve a comprobar cada solicitud.
          </CardContent>
        </Card>
      </div>
    </>
  )
}
