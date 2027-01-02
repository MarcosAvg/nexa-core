import { ErrorAlert } from '@/components/shared/error-alert'
import { EmptyState } from '@/components/shared/empty-state'
import { ModalFooter } from '@/components/shared/modal-footer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import {
  filteredMatchedRows,
  formatUsageAverage,
  usageUnitOptions,
} from '../domain/usage'
import type { MediaUsagePreview } from '../schemas'
import {
  UsageDuplicates,
  UsageMatchedTable,
  UsageUnmatchedList,
} from './media-usage-table'

export type UsageResultsStepProps = {
  preview: MediaUsagePreview
  threshold: number | null
  selectedUnitId: string
  exporting: 'xlsx' | 'zip' | null
  loading?: boolean
  error: string | null
  onThresholdChange: (value: number | null) => void
  onUnitChange: (unitId: string) => void
  onImportAnother: () => void
  onExportXlsx: () => void
  onExportZip: () => void
}

function parseThreshold(raw: string): number | null {
  if (raw.trim() === '') return null
  const parsed = Number(raw)
  return Number.isFinite(parsed) ? Math.trunc(parsed) : null
}

function UsageStats({ preview }: { preview: MediaUsagePreview }) {
  const stats = [
    ['Filas', String(preview.totalRows)],
    ['Folios únicos', String(preview.uniqueFolios)],
    ['Con coincidencias', String(preview.matchedCount)],
    ['Sin coincidencias', String(preview.unmatchedCount)],
    ['Usos totales', String(preview.totalUses)],
    ['Promedio de usos', formatUsageAverage(preview.averageUses)],
    ['Bajo uso', String(preview.lowUseCount)],
    ['Sin uso', String(preview.noUseCount)],
  ]
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {stats.map(([label, value]) => (
        <div
          key={label}
          className="flex flex-col gap-0.5 rounded-lg border border-border bg-card px-3 py-2 shadow-xs"
        >
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="text-base font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function UsageControls({
  preview,
  threshold,
  selectedUnitId,
  disabled,
  onThresholdChange,
  onUnitChange,
}: {
  preview: MediaUsagePreview
  threshold: number | null
  selectedUnitId: string
  disabled: boolean
  onThresholdChange: (value: number | null) => void
  onUnitChange: (unitId: string) => void
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <Label htmlFor="media-usage-threshold">Umbral de bajo uso</Label>
        <Input
          id="media-usage-threshold"
          type="number"
          min={0}
          max={10000}
          step={1}
          value={threshold ?? ''}
          disabled={disabled}
          onChange={(event) =>
            onThresholdChange(parseThreshold(event.target.value))
          }
        />
        <p className="text-xs text-muted-foreground">
          {preview.mediaType.name} · los conteos menores al umbral se marcan
          como bajo uso.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="media-usage-unit">Unidad organizacional</Label>
        <Select
          id="media-usage-unit"
          value={selectedUnitId}
          disabled={disabled}
          onChange={(event) => onUnitChange(event.target.value)}
        >
          {usageUnitOptions(preview).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </div>
    </div>
  )
}

function UsageMatchedSection({
  preview,
  selectedUnitId,
}: {
  preview: MediaUsagePreview
  selectedUnitId: string
}) {
  const matchedRows = filteredMatchedRows(preview, selectedUnitId)
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">Directorio con conteo</h3>
      {matchedRows.length === 0 ? (
        <EmptyState
          title="Sin coincidencias"
          description="Ningún folio del archivo coincide con medios de tu alcance."
        />
      ) : (
        <UsageMatchedTable rows={matchedRows} />
      )}
    </section>
  )
}

function UsageResultsFooter({
  hasMatches,
  isBusy,
  onImportAnother,
  onExportXlsx,
  onExportZip,
}: {
  hasMatches: boolean
  isBusy: boolean
  onImportAnother: () => void
  onExportXlsx: () => void
  onExportZip: () => void
}) {
  return (
    <ModalFooter>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={isBusy}
          onClick={onImportAnother}
        >
          Importar otro archivo
        </Button>
        {hasMatches ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={onExportXlsx}
            >
              Exportar XLSX
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={onExportZip}
            >
              Todas las unidades (ZIP)
            </Button>
          </div>
        ) : null}
      </div>
    </ModalFooter>
  )
}

export function MediaUsageResultsStep({
  preview,
  threshold,
  selectedUnitId,
  exporting,
  loading = false,
  error,
  onThresholdChange,
  onUnitChange,
  onImportAnother,
  onExportXlsx,
  onExportZip,
}: UsageResultsStepProps) {
  const isBusy = exporting !== null || loading
  return (
    <div className="flex flex-col gap-4">
      <UsageStats preview={preview} />
      <UsageControls
        preview={preview}
        threshold={threshold}
        selectedUnitId={selectedUnitId}
        disabled={isBusy}
        onThresholdChange={onThresholdChange}
        onUnitChange={onUnitChange}
      />
      <UsageDuplicates duplicates={preview.duplicates} />
      {error ? <ErrorAlert error={error} fallback={error} /> : null}
      <UsageMatchedSection preview={preview} selectedUnitId={selectedUnitId} />
      <UsageUnmatchedList rows={preview.unmatched} />
      <UsageResultsFooter
        hasMatches={preview.matched.length > 0}
        isBusy={isBusy}
        onImportAnother={onImportAnother}
        onExportXlsx={onExportXlsx}
        onExportZip={onExportZip}
      />
    </div>
  )
}
