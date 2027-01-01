import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { buildingFloorGroups } from '../domain/chart-data'
import { usePersonnelDashboard } from '../hooks/use-dashboard-metrics'
import { DistributionList } from './distribution-list'

export function PersonnelLocationCard() {
  const query = usePersonnelDashboard()
  if (!query.enabled) return null
  const data = query.data
  const groups = data ? buildingFloorGroups(data) : []

  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal por edificio y piso</CardTitle>
        <CardDescription>
          Por edificio, con barras por piso y su total.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {query.isLoading ? (
          <p className="text-xs text-muted-foreground">Cargando métricas…</p>
        ) : null}
        {query.error ? (
          <p className="text-xs text-muted-foreground">
            No se pudieron cargar las métricas de ubicación.
          </p>
        ) : null}
        {data && data.byBuilding.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Sin personal registrado.
          </p>
        ) : null}
        {data && groups.length > 0 ? (
          <DistributionList
            groups={groups}
            label="Personal por edificio y piso"
          />
        ) : null}
      </CardContent>
    </Card>
  )
}
