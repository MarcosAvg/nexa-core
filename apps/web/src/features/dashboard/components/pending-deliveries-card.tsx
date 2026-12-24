import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useAuth } from '@/features/auth'
import {
  deliverySearchSchema,
  fetchPendingDeliveries,
} from '@/features/deliveries'
import { deliveriesKeys } from '@/lib/query-keys'

const pendingSearch = deliverySearchSchema.parse({})

export function PendingDeliveriesCard() {
  const { can } = useAuth()
  const canView =
    can('personnel.view') || can('media.view') || can('tickets.view')
  const query = useQuery({
    queryKey: deliveriesKeys.pending('dashboard'),
    queryFn: () => fetchPendingDeliveries(pendingSearch),
    enabled: canView,
  })
  if (!canView) return null
  const count = query.data?.total
  return (
    <Card>
      <CardHeader>
        <CardTitle>Personas por entregar</CardTitle>
        <CardDescription>
          Personas con medios asignados pendientes de entrega.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Link
          to="/por-entregar"
          search={pendingSearch}
          className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted/40"
        >
          <span>Personas pendientes</span>
          <span className="font-semibold tabular-nums">
            {count === undefined ? '—' : count}
          </span>
        </Link>
      </CardContent>
    </Card>
  )
}
