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
import { useDashboardFilters } from '../hooks/dashboard-filters-context'
import { usePersonnelDashboard } from '../hooks/use-dashboard-metrics'
import type { PersonnelDashboard } from '../schemas'
import { DonutChart, type DonutDatum } from './dashboard-charts'

function statusData(
  counts: PersonnelDashboard['byAdministrativeStatus'],
): DonutDatum[] {
  return [
    {
      key: 'active',
      label: administrativeStatusLabels.active ?? 'Activo',
      value: counts.active,
      color: 'var(--success)',
    },
    {
      key: 'blocked',
      label: administrativeStatusLabels.blocked ?? 'Bloqueado',
      value: counts.blocked,
      color: 'var(--warning)',
    },
    {
      key: 'terminated',
      label: administrativeStatusLabels.terminated ?? 'Baja',
      value: counts.terminated,
      color: 'var(--muted-foreground)',
    },
  ]
}

function situationData(
  counts: PersonnelDashboard['byAccessSituation'],
): DonutDatum[] {
  return [
    {
      key: 'without_access',
      label: accessSituationLabels.without_access ?? 'Sin acceso',
      value: counts.withoutAccess,
      color: 'var(--destructive)',
    },
    {
      key: 'partial',
      label: accessSituationLabels.partial ?? 'Parcial',
      value: counts.partial,
      color: 'var(--warning)',
    },
    {
      key: 'complete',
      label: accessSituationLabels.complete ?? 'Completo',
      value: counts.complete,
      color: 'var(--success)',
    },
  ]
}

export function PersonnelOverviewCard() {
  const query = usePersonnelDashboard()
  const { filters, toggleFilter } = useDashboardFilters()
  if (!query.enabled) return null
  const data = query.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal por estado y acceso</CardTitle>
        <CardDescription>
          {data ? `Total de personal: ${data.total}. ` : null}
          Estado administrativo y situación de acceso del personal activo.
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
            <div className="grid gap-4 sm:grid-cols-2">
              <DonutChart
                title="Estado administrativo"
                data={statusData(data.byAdministrativeStatus)}
                centerLabel="Total"
                selectedKey={filters.pStatus}
                onSelect={(key) => toggleFilter('pStatus', key)}
              />
              <DonutChart
                title="Situación de acceso (activos)"
                data={situationData(data.byAccessSituation)}
                centerLabel="Activos"
                selectedKey={filters.pAccess}
                onSelect={(key) => toggleFilter('pAccess', key)}
              />
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2 text-xs">
              <span className="text-muted-foreground">
                En proceso: tiquet activo o medio asignado sin entregar
              </span>
              <span className="font-semibold tabular-nums">
                {data.byAccessSituation.inProcess}
              </span>
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
