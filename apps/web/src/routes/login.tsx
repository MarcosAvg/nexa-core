import { useQuery } from '@tanstack/react-query'
import { Navigate, createFileRoute } from '@tanstack/react-router'

import { Alert, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  LoadingScreen,
  LoginForm,
  SetupForm,
  fetchSetupStatus,
  useAuth,
} from '@/features/auth'
import { authKeys } from '@/lib/query-keys'

export const Route = createFileRoute('/login')({
  component: LoginPage,
})

function BrandPanel() {
  return (
    <aside className="hidden flex-1 flex-col bg-primary/5 p-10 lg:flex">
      <span className="text-2xl font-semibold tracking-tight">Nexa</span>
      <div className="my-auto flex flex-col gap-3">
        <h1 className="max-w-md text-3xl font-semibold tracking-tight">
          Gestión de accesos, personal y solicitudes
        </h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Plataforma autoalojada y multiusuario. Los flujos de negocio están en
          definición; esta base solo incluye el acceso y la plataforma.
        </p>
      </div>
    </aside>
  )
}

function AccessCard({ setupRequired }: { setupRequired: boolean }) {
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>
          {setupRequired ? 'Primer arranque' : 'Iniciar sesión'}
        </CardTitle>
        <CardDescription>
          {setupRequired
            ? 'Crea la cuenta administradora inicial de esta instancia.'
            : 'Ingresa con tu correo y contraseña.'}
        </CardDescription>
      </CardHeader>
      <CardContent>{setupRequired ? <SetupForm /> : <LoginForm />}</CardContent>
    </Card>
  )
}

function LoginPage() {
  const { status } = useAuth()
  const setup = useQuery({
    queryKey: authKeys.setupStatus,
    queryFn: fetchSetupStatus,
    retry: false,
  })

  if (status === 'loading' || setup.isLoading) return <LoadingScreen />
  if (status === 'signed-in') return <Navigate to="/" replace />

  return (
    <main className="flex min-h-svh bg-background text-foreground">
      <BrandPanel />
      <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
        <header className="flex flex-col items-center gap-1 text-center lg:hidden">
          <h1 className="text-2xl font-semibold tracking-tight">Nexa</h1>
          <p className="text-sm text-muted-foreground">
            Gestión de accesos, personal y solicitudes
          </p>
        </header>
        {setup.isError ? (
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>No se pudo consultar el estado</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Alert variant="destructive">
                <AlertTitle>Revisa que el servidor esté disponible.</AlertTitle>
              </Alert>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => void setup.refetch()}
              >
                Reintentar
              </Button>
            </CardContent>
          </Card>
        ) : (
          <AccessCard setupRequired={Boolean(setup.data?.required)} />
        )}
      </div>
    </main>
  )
}
