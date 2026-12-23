import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'

import { useAuth } from '@/features/auth'
import { fetchTickets, ticketSearchSchema } from '@/features/tickets'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

const openSearch = ticketSearchSchema.parse({ status: 'open' })
const pausedSearch = ticketSearchSchema.parse({ status: 'paused' })
const mineSearch = ticketSearchSchema.parse({ attending: 'me' })

function QueueRow({
  label,
  count,
  search,
}: {
  label: string
  count: number | null
  search: ReturnType<typeof ticketSearchSchema.parse>
}) {
  return (
    <Link
      to="/tiquets"
      search={search}
      className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted/40"
    >
      <span>{label}</span>
      <span className="font-semibold tabular-nums">
        {count === null ? '—' : count}
      </span>
    </Link>
  )
}

export function TicketQueueCard() {
  const { can } = useAuth()
  const canView = can('tickets.view')
  const canAttend = can('tickets.attend')
  const openQuery = useQuery({
    queryKey: ['tickets', 'list', 'dashboard-open'],
    queryFn: () => fetchTickets(openSearch),
    enabled: canView,
  })
  const pausedQuery = useQuery({
    queryKey: ['tickets', 'list', 'dashboard-paused'],
    queryFn: () => fetchTickets(pausedSearch),
    enabled: canView,
  })
  const mineQuery = useQuery({
    queryKey: ['tickets', 'list', 'dashboard-mine'],
    queryFn: () => fetchTickets(mineSearch),
    enabled: canView && canAttend,
  })
  if (!canView) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle>Cola de tiquets</CardTitle>
        <CardDescription>
          Pendientes que puedes atender según tu alcance.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <QueueRow
          label="Abiertos para atender"
          count={openQuery.data?.total ?? null}
          search={openSearch}
        />
        {canAttend ? (
          <QueueRow
            label="En atención por mí"
            count={mineQuery.data?.total ?? null}
            search={mineSearch}
          />
        ) : null}
        <QueueRow
          label="Pausados"
          count={pausedQuery.data?.total ?? null}
          search={pausedSearch}
        />
      </CardContent>
    </Card>
  )
}
