import { ExportButton } from '@/components/shared/export-button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  growthPeriodLabel,
  growthRows,
  type GrowthBreakdownKind,
} from '../domain/growth'
import type { PersonnelGrowth } from '../schemas'
import {
  GrowthBreakdown,
  GrowthFilters,
  GrowthSummary,
  GrowthTabs,
  type GrowthMediaTypeOption,
} from './personnel-growth-parts'

type PersonnelGrowthCardViewProps = {
  data: PersonnelGrowth | null
  loading: boolean
  error: boolean
  from: string
  to: string
  mediaTypeId: string
  mediaTypes: GrowthMediaTypeOption[]
  breakdown: GrowthBreakdownKind
  onFromChange: (value: string) => void
  onToChange: (value: string) => void
  onMediaTypeChange: (value: string) => void
  onBreakdownChange: (value: GrowthBreakdownKind) => void
  loadExport: () => Promise<Blob>
}

function GrowthHeader({
  data,
  loadExport,
}: {
  data: PersonnelGrowth | null
  loadExport: () => Promise<Blob>
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <CardTitle>Crecimiento de plantilla</CardTitle>
        <CardDescription>
          {data
            ? growthPeriodLabel(data)
            : 'Altas por fecha de creación en el periodo seleccionado.'}
        </CardDescription>
      </div>
      <ExportButton
        filenamePrefix="Crecimiento_Personal_Nexa"
        loadFile={loadExport}
      />
    </div>
  )
}

export function PersonnelGrowthCardView({
  data,
  loading,
  error,
  from,
  to,
  mediaTypeId,
  mediaTypes,
  breakdown,
  onFromChange,
  onToChange,
  onMediaTypeChange,
  onBreakdownChange,
  loadExport,
}: PersonnelGrowthCardViewProps) {
  const rows = data ? growthRows(data, breakdown) : []
  return (
    <Card>
      <CardHeader className="gap-3">
        <GrowthHeader data={data} loadExport={loadExport} />
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <GrowthFilters
          from={from}
          to={to}
          mediaTypeId={mediaTypeId}
          mediaTypes={mediaTypes}
          onFromChange={onFromChange}
          onToChange={onToChange}
          onMediaTypeChange={onMediaTypeChange}
        />
        {loading ? (
          <p className="text-xs text-muted-foreground">Cargando crecimiento…</p>
        ) : null}
        {error ? (
          <p className="text-xs text-muted-foreground">
            No se pudo cargar el crecimiento de plantilla.
          </p>
        ) : null}
        {data ? <GrowthSummary totals={data.totals} /> : null}
        {data ? (
          <GrowthTabs breakdown={breakdown} onChange={onBreakdownChange} />
        ) : null}
        {!loading && !error ? <GrowthBreakdown rows={rows} /> : null}
        <p className="text-xs text-muted-foreground">
          Solo altas por fecha de creación; ubicación y unidad actuales.
        </p>
      </CardContent>
    </Card>
  )
}
