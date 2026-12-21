import { createFileRoute } from '@tanstack/react-router'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Hola, {user?.fullName}
        </h1>
        <p className="text-sm text-muted-foreground">
          La base técnica de Nexa está lista.
        </p>
      </div>

      <Alert>
        <div className="flex flex-col gap-1">
          <AlertTitle>Sin módulos de negocio todavía</AlertTitle>
          <AlertDescription>
            Las reglas, roles y flujos de solicitudes están pendientes de
            definición. No hay tablas de dominio ni migración de datos.
          </AlertDescription>
        </div>
      </Alert>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Base de plataforma</CardTitle>
            <CardDescription>
              Autenticación local, sesiones opacas y migraciones SQL.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            PostgreSQL 17 es la única fuente de verdad del esquema; la
            autorización vive en el servidor.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Siguiente paso</CardTitle>
            <CardDescription>
              Definir dominio y flujos antes de implementar.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Consulta docs/concepts/negocio.md y el prompt de definición de
            dominio en el repositorio.
          </CardContent>
        </Card>
      </div>
    </>
  )
}
