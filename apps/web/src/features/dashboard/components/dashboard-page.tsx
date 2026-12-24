import { Link } from '@tanstack/react-router'
import {
  Bell,
  Building2,
  CreditCard,
  ScrollText,
  ShieldCheck,
  Ticket,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react'

import { PageHeader } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useAuth } from '@/features/auth'
import { dashboardLinks, type DashboardLinkKey } from '../domain/dashboard'
import { useDashboardSummary } from '../hooks/use-dashboard-summary'
import { DashboardKpis } from './dashboard-kpis'
import { PendingDeliveriesCard } from './pending-deliveries-card'
import { TicketMetricsCard } from './ticket-metrics-card'
import { TicketQueueCard } from './ticket-queue-card'

const LINK_ICONS: Record<DashboardLinkKey, LucideIcon> = {
  personnel: Users,
  media: CreditCard,
  tickets: Ticket,
  structure: Building2,
  audit: ScrollText,
  users: UserCog,
  roles: ShieldCheck,
}

function QuickActions({ can }: { can: ReturnType<typeof useAuth>['can'] }) {
  const links = dashboardLinks(can)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Accesos rápidos</CardTitle>
        <CardDescription>
          Módulos habilitados para tu rol y alcance.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {links.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Tu rol no tiene módulos habilitados.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {links.map((link) => {
              const Icon = LINK_ICONS[link.key]
              return (
                <Button
                  key={link.key}
                  asChild
                  variant="outline"
                  className="min-h-11 justify-start"
                >
                  <Link to={link.to}>
                    <Icon aria-hidden="true" />
                    {link.label}
                  </Link>
                </Button>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function SessionCard() {
  const { user } = useAuth()
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sesión actual</CardTitle>
        <CardDescription>
          Tu acceso está delimitado por tu rol y por el alcance configurado.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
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
        <p className="flex items-center gap-1 text-xs">
          <Bell aria-hidden="true" className="size-3.5" />
          Las notificaciones se actualizan periódicamente.
        </p>
      </CardContent>
    </Card>
  )
}

export function DashboardPage() {
  const { user, can } = useAuth()
  const summary = useDashboardSummary()
  return (
    <>
      <PageHeader
        title={`Hola, ${user?.fullName ?? ''}`}
        description="Resumen de tu instancia y accesos rápidos."
      />
      <DashboardKpis summary={summary} can={can} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <QuickActions can={can} />
        <div className="flex flex-col gap-4">
          <PendingDeliveriesCard />
          <TicketQueueCard />
          <TicketMetricsCard />
          <SessionCard />
        </div>
      </div>
    </>
  )
}
