import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { usePersonnelDashboard } from '../hooks/use-dashboard-metrics'

export function UnitsByBuildingCard() {
  const query = usePersonnelDashboard()
  if (!query.enabled) return null
  const data = query.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>Unidades por edificio</CardTitle>
        <CardDescription>
          Personal de cada unidad organizacional por edificio.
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
        {data?.unitsByBuilding.map((building) => (
          <div key={building.buildingId} className="flex flex-col gap-1">
            <p className="font-medium">{building.buildingName}</p>
            <ul className="ml-3 flex flex-col gap-1 border-l pl-3 text-xs text-muted-foreground">
              {building.units.map((unit) => (
                <li key={unit.unitId} className="flex justify-between gap-2">
                  <span>{unit.unitName}</span>
                  <span className="tabular-nums">{unit.total}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
