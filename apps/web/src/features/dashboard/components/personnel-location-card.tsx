import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { usePersonnelDashboard } from '../hooks/use-dashboard-metrics'

export function PersonnelLocationCard() {
  const query = usePersonnelDashboard()
  if (!query.enabled) return null
  const data = query.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal por edificio y piso</CardTitle>
        <CardDescription>
          Ubicación administrativa base del personal.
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
        {data?.byBuilding.map((building) => (
          <div key={building.buildingId} className="flex flex-col gap-1">
            <div className="flex items-center justify-between font-medium">
              <span>{building.buildingName}</span>
              <span className="tabular-nums">
                {building.total} · {building.active} activos
              </span>
            </div>
            <ul className="ml-3 flex flex-col gap-1 border-l pl-3 text-xs text-muted-foreground">
              {data.byFloor
                .filter((floor) => floor.buildingId === building.buildingId)
                .map((floor) => (
                  <li
                    key={floor.floorId}
                    className="flex items-center justify-between"
                  >
                    <span>{floor.floorName}</span>
                    <span className="tabular-nums">{floor.total}</span>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
