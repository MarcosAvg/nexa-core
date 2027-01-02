import { Link } from '@tanstack/react-router'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { provisionalSearchSchema } from '@/features/provisional-access'
import { useProvisionalDashboard } from '../hooks/use-dashboard-metrics'
import type { ProvisionalDashboard } from '../schemas'
import { StatTile } from './dashboard-parts'

const provisionalSearch = provisionalSearchSchema.parse({})

function formatTime(value: string) {
  return new Intl.DateTimeFormat('es-MX', {
    timeStyle: 'short',
    dateStyle: 'medium',
  }).format(new Date(value))
}

function RecentEntries({
  entries,
}: {
  entries: ProvisionalDashboard['recent']
}) {
  if (entries.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Sin registros de acceso provisional hoy.
      </p>
    )
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
        >
          <span className="font-medium">
            {entry.personName} · {entry.buildingName}
          </span>
          <span className="text-muted-foreground">
            {entry.reasonName} · {formatTime(entry.recordedAt)}
          </span>
        </li>
      ))}
    </ul>
  )
}

function ProvisionalAccessCardView({
  data,
  loading,
  error,
  date,
}: {
  data: ProvisionalDashboard | null
  loading: boolean
  error: boolean
  date: string
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Acceso provisional de hoy</CardTitle>
        <CardDescription>
          Registros del día en tu alcance ({data?.date ?? date}).
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {loading ? (
          <p className="text-xs text-muted-foreground">Cargando métricas…</p>
        ) : null}
        {error ? (
          <p className="text-xs text-muted-foreground">
            No se pudieron cargar los registros provisionales.
          </p>
        ) : null}
        {data ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <StatTile label="Registros hoy" value={data.total} />
              <StatTile label="Personas únicas" value={data.uniquePeople} />
            </div>
            <RecentEntries entries={data.recent} />
            <Link
              to="/acceso-provisional"
              search={provisionalSearch}
              className="text-xs font-medium underline underline-offset-2"
            >
              Ir a acceso provisional
            </Link>
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}

export function ProvisionalAccessCard() {
  const query = useProvisionalDashboard()
  if (!query.enabled) return null
  return (
    <ProvisionalAccessCardView
      data={query.data ?? null}
      loading={query.isLoading}
      error={Boolean(query.error)}
      date=""
    />
  )
}
