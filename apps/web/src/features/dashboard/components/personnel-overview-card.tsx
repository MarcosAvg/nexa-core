import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  accessSituationLabels,
  administrativeStatusLabels,
} from '@/features/personnel'
import { usePersonnelDashboard } from '../hooks/use-dashboard-metrics'
import type { PersonnelDashboard } from '../schemas'
import { StatTile } from './dashboard-parts'

function StatusTiles({
  counts,
}: {
  counts: PersonnelDashboard['byAdministrativeStatus']
}) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      <StatTile
        label={administrativeStatusLabels.active ?? 'Activo'}
        value={counts.active}
      />
      <StatTile
        label={administrativeStatusLabels.blocked ?? 'Bloqueado'}
        value={counts.blocked}
      />
      <StatTile
        label={administrativeStatusLabels.terminated ?? 'Baja'}
        value={counts.terminated}
      />
    </div>
  )
}

function SituationTiles({
  counts,
}: {
  counts: PersonnelDashboard['byAccessSituation']
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <StatTile
        label={accessSituationLabels.without_access ?? 'Sin acceso'}
        value={counts.withoutAccess}
      />
      <StatTile
        label={accessSituationLabels.partial ?? 'Parcial'}
        value={counts.partial}
      />
      <StatTile
        label={accessSituationLabels.complete ?? 'Completo'}
        value={counts.complete}
      />
      <StatTile label="En proceso" value={counts.inProcess} />
    </div>
  )
}

export function PersonnelOverviewCard() {
  const query = usePersonnelDashboard()
  if (!query.enabled) return null
  const data = query.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal por estado y acceso</CardTitle>
        <CardDescription>
          Estado administrativo y situación de acceso calculada del personal
          activo.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {query.isLoading ? (
          <p className="text-xs text-muted-foreground">Cargando métricas…</p>
        ) : null}
        {query.error ? (
          <p className="text-xs text-muted-foreground">
            No se pudieron cargar las métricas de personal.
          </p>
        ) : null}
        {data ? (
          <>
            <StatusTiles counts={data.byAdministrativeStatus} />
            <SituationTiles counts={data.byAccessSituation} />
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
