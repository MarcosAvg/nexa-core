import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { mediaStatusLabels } from '@/features/media'
import { useMediaDashboard } from '../hooks/use-dashboard-metrics'
import type { MediaDashboard } from '../schemas'
import { StatTile } from './dashboard-parts'

const STATUS_KEYS = [
  'available',
  'assigned',
  'delivered',
  'blocked',
  'retired',
] as const

function MediaTypeTable({ items }: { items: MediaDashboard['byType'] }) {
  if (items.length === 0) {
    return <p className="text-xs text-muted-foreground">Sin tipos de medio.</p>
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead className="text-muted-foreground">
          <tr className="border-b text-left">
            <th className="py-1 pr-2 font-medium">Tipo</th>
            {STATUS_KEYS.map((status) => (
              <th key={status} className="px-1.5 py-1 text-right font-medium">
                {mediaStatusLabels[status] ?? status}
              </th>
            ))}
            <th className="py-1 pl-2 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {items.map((type) => (
            <tr key={type.mediaTypeId} className="border-b last:border-0">
              <td className="py-1 pr-2">{type.name}</td>
              {STATUS_KEYS.map((status) => (
                <td
                  key={status}
                  className="px-1.5 py-1 text-right tabular-nums"
                >
                  {type[status]}
                </td>
              ))}
              <td className="py-1 pl-2 text-right font-medium tabular-nums">
                {type.total}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function MediaStockCard() {
  const query = useMediaDashboard()
  if (!query.enabled) return null
  const data = query.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>Stock de medios por tipo</CardTitle>
        <CardDescription>
          Inventario por estado del ciclo de vida del medio.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {query.isLoading ? (
          <p className="text-xs text-muted-foreground">Cargando métricas…</p>
        ) : null}
        {query.error ? (
          <p className="text-xs text-muted-foreground">
            No se pudieron cargar las métricas de medios.
          </p>
        ) : null}
        {data ? (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {STATUS_KEYS.map((status) => (
                <StatTile
                  key={status}
                  label={mediaStatusLabels[status] ?? status}
                  value={data.stock[status]}
                />
              ))}
            </div>
            <MediaTypeTable items={data.byType} />
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
