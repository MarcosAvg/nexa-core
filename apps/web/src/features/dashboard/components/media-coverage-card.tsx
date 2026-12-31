import { Link } from '@tanstack/react-router'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { deliverySearchSchema } from '@/features/deliveries'
import { useMediaDashboard } from '../hooks/use-dashboard-metrics'
import { coveragePercent } from '../domain/coverage'
import type { MediaDashboard } from '../schemas'
import { StatTile } from './dashboard-parts'

const pendingSearch = deliverySearchSchema.parse({})

function CoverageList({ items }: { items: MediaDashboard['byType'] }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((type) => {
        const percent = coveragePercent(type.readyPeople, type.requiredPeople)
        return (
          <li key={type.mediaTypeId} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span>{type.name}</span>
              <span className="tabular-nums text-muted-foreground">
                {type.requiredPeople === 0
                  ? 'Sin demanda'
                  : `${type.readyPeople} de ${type.requiredPeople} (${percent ?? 0}%)`}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${percent ?? 0}%` }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function MediaCoverageCard() {
  const query = useMediaDashboard()
  if (!query.enabled) return null
  const data = query.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cobertura de medios y entregas pendientes</CardTitle>
        <CardDescription>
          Personas activas con medio listo de cada tipo requerido y entregas por
          completar.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {query.isLoading ? (
          <p className="text-xs text-muted-foreground">Cargando métricas…</p>
        ) : null}
        {query.error ? (
          <p className="text-xs text-muted-foreground">
            No se pudo cargar la cobertura de medios.
          </p>
        ) : null}
        {data ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              <Link
                to="/por-entregar"
                search={pendingSearch}
                className="rounded-lg"
              >
                <StatTile
                  label="Pendientes de entrega"
                  value={data.pendingDeliveries.total}
                />
              </Link>
              <StatTile
                label="Falta programación"
                value={data.pendingDeliveries.pendingProgramming}
              />
              <StatTile
                label="Falta responsiva"
                value={data.pendingDeliveries.pendingResponsiva}
              />
            </div>
            <CoverageList items={data.byType} />
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
