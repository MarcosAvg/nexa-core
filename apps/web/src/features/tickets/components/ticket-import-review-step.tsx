import { useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { ModalFooter } from '@/components/shared/modal-footer'
import { Button } from '@/components/ui/button'
import { ticketTypeLabels } from '../domain/labels'
import type {
  ImportDecisions,
  ImportRowDto,
  ImportRowStatus,
  ImportSheet,
} from '../import-schemas'
import { TicketImportReviewRow } from './ticket-import-review-row'

type StatusFilter = 'all' | ImportRowStatus

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'needs_resolution', label: 'Requieren decisión' },
  { value: 'ready', label: 'Listas' },
  { value: 'warning', label: 'Con advertencia' },
]

function ReviewFilters({
  sheets,
  sheetFilter,
  statusFilter,
  onSheet,
  onStatus,
}: {
  sheets: ImportSheet[]
  sheetFilter: 'all' | ImportSheet
  statusFilter: StatusFilter
  onSheet: (sheet: 'all' | ImportSheet) => void
  onStatus: (status: StatusFilter) => void
}) {
  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        <Button
          type="button"
          size="sm"
          variant={sheetFilter === 'all' ? 'default' : 'outline'}
          onClick={() => onSheet('all')}
        >
          Todas
        </Button>
        {sheets.map((sheet) => (
          <Button
            key={sheet}
            type="button"
            size="sm"
            variant={sheetFilter === sheet ? 'default' : 'outline'}
            onClick={() => onSheet(sheet)}
          >
            {ticketTypeLabels[sheet] ?? sheet}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {STATUS_FILTERS.map((filter) => (
          <Button
            key={filter.value}
            type="button"
            size="sm"
            variant={statusFilter === filter.value ? 'default' : 'outline'}
            onClick={() => onStatus(filter.value)}
          >
            {filter.label}
          </Button>
        ))}
      </div>
    </>
  )
}

function ReviewFooter({
  selectedCount,
  isBusy,
  canCommit,
  onBack,
  onCommit,
  onClose,
}: {
  selectedCount: number
  isBusy: boolean
  canCommit: boolean
  onBack: () => void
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
            Volver
          </Button>
        </div>
        <Button
          type="button"
          disabled={!canCommit || isBusy}
          onClick={onCommit}
        >
          {`Importar ${selectedCount} tiquets`}
        </Button>
      </div>
    </ModalFooter>
  )
}

function ReviewList({
  rows,
  decisions,
  isBusy,
  onDecision,
}: {
  rows: ImportRowDto[]
  decisions: ImportDecisions
  isBusy: boolean
  onDecision: (key: string, personId: string) => void
}) {
  return (
    <div className="flex max-h-[45vh] flex-col gap-2 overflow-y-auto pr-1">
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No hay filas seleccionadas con este filtro.
        </p>
      ) : (
        rows.map((row) => (
          <TicketImportReviewRow
            key={row.key}
            row={row}
            decision={decisions[row.key]}
            isBusy={isBusy}
            onDecision={onDecision}
          />
        ))
      )}
    </div>
  )
}

export function TicketImportReviewStep({
  rows,
  selected,
  decisions,
  isBusy,
  canCommit,
  error,
  onDecision,
  onBack,
  onCommit,
  onClose,
}: {
  rows: ImportRowDto[]
  selected: Set<string>
  decisions: ImportDecisions
  isBusy: boolean
  canCommit: boolean
  error?: Error | null
  onDecision: (key: string, personId: string) => void
  onBack: () => void
  onCommit: () => void
  onClose: () => void
}) {
  const selectedRows = rows.filter((row) => selected.has(row.key))
  const sheets = [...new Set(selectedRows.map((row) => row.sheet))]
  const [sheetFilter, setSheetFilter] = useState<'all' | ImportSheet>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const visible = selectedRows.filter(
    (row) =>
      (sheetFilter === 'all' || row.sheet === sheetFilter) &&
      (statusFilter === 'all' || row.status === statusFilter),
  )
  return (
    <div className="flex flex-col gap-4">
      {error ? <ErrorAlert error={error} /> : null}
      <ReviewFilters
        sheets={sheets}
        sheetFilter={sheetFilter}
        statusFilter={statusFilter}
        onSheet={setSheetFilter}
        onStatus={setStatusFilter}
      />
      <ReviewList
        rows={visible}
        decisions={decisions}
        isBusy={isBusy}
        onDecision={onDecision}
      />
      <ReviewFooter
        selectedCount={selected.size}
        isBusy={isBusy}
        canCommit={canCommit}
        onBack={onBack}
        onCommit={onCommit}
        onClose={onClose}
      />
    </div>
  )
}
