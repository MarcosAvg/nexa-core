import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { cn } from '@/lib/utils'
import { buildingFloorChart, type FloorSeriesEntry } from '../domain/chart-data'
import { useDashboardFilters } from '../hooks/dashboard-filters-context'
import { usePersonnelDashboard } from '../hooks/use-dashboard-metrics'
import type { PersonnelDashboard } from '../schemas'

function floorConfig(floors: FloorSeriesEntry[]): ChartConfig {
  return Object.fromEntries(
    floors.map((floor) => [
      floor.key,
      { label: floor.floorName, color: floor.color },
    ]),
  )
}

function BuildingChart({ data }: { data: PersonnelDashboard }) {
  const { floors, rows } = buildingFloorChart(data)
  return (
    <ChartContainer config={floorConfig(floors)} className="h-56 w-full">
      <BarChart data={rows} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="name"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
        />
        <YAxis
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          width={28}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        {floors.length > 0 ? (
          floors.map((floor) => (
            <Bar
              key={floor.key}
              dataKey={floor.key}
              stackId="floors"
              fill={`var(--color-${floor.key})`}
            />
          ))
        ) : (
          <Bar dataKey="total" fill="var(--chart-1)" />
        )}
      </BarChart>
    </ChartContainer>
  )
}

function BuildingFloorRow({
  building,
  floors,
}: {
  building: PersonnelDashboard['byBuilding'][number]
  floors: FloorSeriesEntry[]
}) {
  const { filters, toggleFilter } = useDashboardFilters()
  return (
    <li className="flex flex-col gap-1">
      <button
        type="button"
        onClick={() => toggleFilter('pBuilding', building.buildingId)}
        aria-pressed={filters.pBuilding === building.buildingId}
        className={cn(
          'flex min-h-11 w-full items-center justify-between rounded px-1 text-left font-medium transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none',
          filters.pBuilding === building.buildingId && 'bg-muted',
        )}
      >
        <span>{building.buildingName}</span>
        <span className="tabular-nums">{building.total}</span>
      </button>
      <ul className="ml-3 flex flex-col gap-1 border-l pl-3 text-muted-foreground">
        {floors
          .filter((floor) => floor.buildingId === building.buildingId)
          .map((floor) => (
            <li key={floor.floorId}>
              <button
                type="button"
                onClick={() => toggleFilter('pFloor', floor.floorId)}
                aria-pressed={filters.pFloor === floor.floorId}
                className={cn(
                  'flex min-h-11 w-full items-center justify-between gap-2 rounded px-1 text-left transition-colors hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none',
                  filters.pFloor === floor.floorId && 'bg-muted font-medium',
                )}
              >
                <span className="flex items-center gap-1.5">
                  <span
                    className="size-2 shrink-0 rounded-[2px]"
                    style={{ backgroundColor: floor.color }}
                  />
                  {floor.floorName}
                </span>
                <span className="tabular-nums">{floor.total}</span>
              </button>
            </li>
          ))}
      </ul>
    </li>
  )
}

function FloorList({
  data,
  floors,
}: {
  data: PersonnelDashboard
  floors: FloorSeriesEntry[]
}) {
  return (
    <ul className="flex flex-col gap-2 text-xs">
      {data.byBuilding.map((building) => (
        <BuildingFloorRow
          key={building.buildingId}
          building={building}
          floors={floors}
        />
      ))}
    </ul>
  )
}

export function PersonnelLocationCard() {
  const query = usePersonnelDashboard()
  if (!query.enabled) return null
  const data = query.data
  const floors = data ? buildingFloorChart(data).floors : []

  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal por edificio y piso</CardTitle>
        <CardDescription>
          Una barra por edificio dividida por piso, con su total. Selecciona un
          edificio o piso para filtrar.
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
        {data ? (
          <>
            <BuildingChart data={data} />
            <FloorList data={data} floors={floors} />
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
