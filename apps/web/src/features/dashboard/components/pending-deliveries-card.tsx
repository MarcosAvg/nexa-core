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
import { fetchPendingDeliveries, mediaSearchSchema } from '@/features/media'
import { mediaKeys } from '@/lib/query-keys'

const pendingSearch = mediaSearchSchema.parse({ view: 'pending' })
const pendingQuerySearch = mediaSearchSchema.parse({})

export function PendingDeliveriesCard() {
  const { can } = useAuth()
  const canView = can('media.view')
  const query = useQuery({
    queryKey: mediaKeys.pendingDeliveries('dashboard'),
    queryFn: () => fetchPendingDeliveries(pendingQuerySearch),
    enabled: canView,
  })
  if (!canView) return null
  const count = query.data?.total
  return (
    <Card>
      <CardHeader>
        <CardTitle>Entregas pendientes</CardTitle>
        <CardDescription>
          Medios asignados que todavía esperan programación, responsiva o
          entrega.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Link
          to="/medios"
          search={pendingSearch}
          className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted/40"
        >
          <span>Por entregar</span>
          <span className="font-semibold tabular-nums">
            {count === undefined ? '—' : count}
          </span>
        </Link>
      </CardContent>
    </Card>
  )
}
