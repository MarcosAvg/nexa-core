import { ErrorAlert } from '@/components/shared/error-alert'
import { ModalFooter } from '@/components/shared/modal-footer'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import type { PersonnelImportRow } from '../import-schemas'

function PersonnelRowItem({
  row,
  checked,
  disabled,
  onToggle,
}: {
  row: PersonnelImportRow
  checked: boolean
  disabled: boolean
  onToggle: () => void
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-card p-2.5 shadow-xs">
      <Checkbox
        className="mt-0.5"
        aria-label={`Seleccionar fila ${row.rowNumber}`}
        checked={checked}
        disabled={disabled || row.status !== 'ready'}
        onChange={onToggle}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm font-medium">{row.summary}</span>
          <StatusBadge
            tone={row.status === 'ready' ? 'success' : 'destructive'}
          >
            {row.status === 'ready' ? 'Lista' : 'Con error'}
          </StatusBadge>
          <span className="text-xs text-muted-foreground">
            Fila {row.rowNumber}
          </span>
        </span>
        {row.issues.length > 0 ? (
          <span className="text-xs text-muted-foreground">
            {row.issues.map((item) => item.message).join(' · ')}
          </span>
        ) : null}
        {row.candidates.length > 0 ? (
          <span className="text-xs text-muted-foreground">
            Candidatos: {row.candidates.map((item) => item.fullName).join(', ')}
          </span>
        ) : null}
        {row.details.entries.length > 0 ? (
          <span className="text-xs text-muted-foreground">
            {row.details.entries
              .map((item) => `${item.label}: ${item.value}`)
              .join(' · ')}
          </span>
        ) : null}
      </span>
    </div>
  )
}

function RowsToolbar({
  rows,
  selected,
  disabled,
  onToggleAll,
}: {
  rows: PersonnelImportRow[]
  selected: Set<string>
  disabled: boolean
  onToggleAll: () => void
}) {
  const ready = rows.filter((row) => row.status === 'ready')
  const allSelected =
    ready.length > 0 && ready.every((row) => selected.has(row.key))
  const errors = rows.filter((row) => row.status === 'error').length
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 shadow-xs">
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <Checkbox
          aria-label="Seleccionar todas las filas listas"
          checked={allSelected}
          disabled={disabled || ready.length === 0}
          onChange={onToggleAll}
        />
        {rows.length} filas · {selected.size} seleccionadas · {errors} con error
      </label>
    </div>
  )
}

function RowsList({
  rows,
  selected,
  disabled,
  onToggleRow,
}: {
  rows: PersonnelImportRow[]
  selected: Set<string>
  disabled: boolean
  onToggleRow: (key: string) => void
}) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        El archivo no contiene filas en la hoja Altas.
      </p>
    )
  }
  return (
    <div className="flex max-h-[45vh] flex-col gap-1.5 overflow-y-auto pr-1">
      {rows.map((row) => (
        <PersonnelRowItem
          key={row.key}
          row={row}
          checked={selected.has(row.key)}
          disabled={disabled}
          onToggle={() => onToggleRow(row.key)}
        />
      ))}
    </div>
  )
}

function ReportDownloadButton({
  isBusy,
  reportDownloading,
  onDownloadReport,
}: {
  isBusy: boolean
  reportDownloading: boolean
  onDownloadReport: () => void
}) {
  return (
    <Button
      type="button"
      variant="outline"
      disabled={isBusy || reportDownloading}
      onClick={onDownloadReport}
    >
      {reportDownloading ? 'Generando…' : 'Descargar reporte de conflictos'}
    </Button>
  )
}

function RowsFooter({
  selectedCount,
  isBusy,
  reportDownloading,
  onBack,
  onDownloadReport,
  onCommit,
  onClose,
}: {
  selectedCount: number
  isBusy: boolean
  reportDownloading: boolean
  onBack: () => void
  onDownloadReport: () => void
  onCommit: () => void
  onClose: () => void
}) {
  return (
    <ModalFooter>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={isBusy}
            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isBusy}
            onClick={onBack}
          >
            Cambiar archivo
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <ReportDownloadButton
            isBusy={isBusy}
            reportDownloading={reportDownloading}
            onDownloadReport={onDownloadReport}
          />
          <Button
            type="button"
            disabled={selectedCount === 0 || isBusy}
            onClick={onCommit}
          >
            {`Importar ${selectedCount} personas`}
          </Button>
        </div>
      </div>
    </ModalFooter>
  )
}

export function PersonnelImportRowsStep({
  rows,
  selected,
  isBusy,
  reportDownloading,
  error,
  onToggleRow,
  onToggleAllReady,
  onBack,
  onDownloadReport,
  onCommit,
  onClose,
}: {
  rows: PersonnelImportRow[]
  selected: Set<string>
  isBusy: boolean
  reportDownloading: boolean
  error?: Error | null
  onToggleRow: (key: string) => void
  onToggleAllReady: () => void
  onBack: () => void
  onDownloadReport: () => void
  onCommit: () => void
  onClose: () => void
}) {
  return (
    <div className="flex flex-col gap-4">
      {error ? <ErrorAlert error={error} fallback={error.message} /> : null}
      <RowsToolbar
        rows={rows}
        selected={selected}
        disabled={isBusy}
        onToggleAll={onToggleAllReady}
      />
      <RowsList
        rows={rows}
        selected={selected}
        disabled={isBusy}
        onToggleRow={onToggleRow}
      />
      <RowsFooter
        selectedCount={selected.size}
        isBusy={isBusy}
        reportDownloading={reportDownloading}
        onBack={onBack}
        onDownloadReport={onDownloadReport}
        onCommit={onCommit}
        onClose={onClose}
      />
    </div>
  )
}
