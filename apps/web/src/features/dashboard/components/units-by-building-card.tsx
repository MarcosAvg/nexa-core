import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { unitsByBuildingGroups } from '../domain/chart-data'
import { usePersonnelDashboard } from '../hooks/use-dashboard-metrics'
import { DistributionList } from './distribution-list'

export function UnitsByBuildingCard() {
  const query = usePersonnelDashboard()
  if (!query.enabled) return null
  const data = query.data
  const groups = data ? unitsByBuildingGroups(data) : []

  return (
    <Card>
      <CardHeader>
        <CardTitle>Unidades por edificio</CardTitle>
        <CardDescription>
          Por edificio, con barras por unidad organizacional y su total.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {query.isLoading ? (
          <p className="text-xs text-muted-foreground">Cargando métricas…</p>
        ) : null}
        {query.error ? (
          <p className="text-xs text-muted-foreground">
            No se pudieron cargar las métricas por unidad.
          </p>
        ) : null}
        {data && data.unitsByBuilding.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Sin unidades con personal.
          </p>
        ) : null}
        {groups.length > 0 ? (
          <DistributionList groups={groups} label="Unidades por edificio" />
        ) : null}
      </CardContent>
    </Card>
  )
}
