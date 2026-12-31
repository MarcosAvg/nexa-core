import { useState } from 'react'

import { ModalFooter } from '@/components/shared/modal-footer'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import type { StatusTone } from '@/lib/status-tone'
import { ticketTypeLabels } from '../domain/labels'
import {
  groupImportRows,
  importRowStatusLabels,
  importSelectionCounts,
  isImportRowSelectable,
} from '../domain/ticket-import'
import type {
  ImportRowDto,
  ImportRowStatus,
  ImportSheet,
} from '../import-schemas'

const statusTone: Record<ImportRowStatus, StatusTone> = {
  ready: 'success',
  warning: 'warning',
  needs_resolution: 'info',
  error: 'destructive',
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3 text-center shadow-xs">
      <p className="text-xl font-bold">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  )
}

function RowsSummary({
  total,
  counts,
}: {
  total: number
  counts: ReturnType<typeof importSelectionCounts>
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <SummaryCard label="Filas" value={total} />
      <SummaryCard label="Seleccionadas" value={counts.selected} />
      <SummaryCard label="Con error" value={counts.error} />
      <SummaryCard
        label="Por revisar"
        value={counts.warning + counts.needsResolution}
      />
    </div>
  )
}

function SheetTabs({
  groups,
  active,
  onSelect,
}: {
  groups: ReturnType<typeof groupImportRows>
  active?: ImportSheet
  onSelect: (sheet: ImportSheet) => void
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {groups.map((group) => (
        <Button
          key={group.sheet}
          type="button"
          size="sm"
          variant={group.sheet === active ? 'default' : 'outline'}
          onClick={() => onSelect(group.sheet)}
        >
          {ticketTypeLabels[group.sheet] ?? group.sheet} ({group.rows.length})
        </Button>
      ))}
    </div>
  )
}

function SheetRows({
  rows,
  selected,
  onToggleRow,
}: {
  rows: ImportRowDto[]
  selected: Set<string>
  onToggleRow: (key: string) => void
}) {
  return (
    <div className="flex max-h-[40vh] flex-col gap-1.5 overflow-y-auto pr-1">
      {rows.map((row) => (
        <div
          key={row.key}
          className="flex items-start gap-3 rounded-lg border border-border bg-card p-2.5 shadow-xs"
        >
          <Checkbox
            className="mt-0.5"
            aria-label={`Seleccionar fila ${row.rowNumber}`}
            checked={selected.has(row.key)}
            disabled={!isImportRowSelectable(row)}
            onChange={() => onToggleRow(row.key)}
          />
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-medium">
                {row.summary}
              </span>
              <StatusBadge tone={statusTone[row.status]}>
                {importRowStatusLabels[row.status]}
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
          </span>
        </div>
      ))}
    </div>
  )
}

function RowsFooter({
  selectedCount,
  onChangeFile,
  onReview,
  onClose,
}: {
  selectedCount: number
  onChangeFile: () => void
  onReview: () => void
  onClose: () => void
}) {
  return (
    <ModalFooter>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="button" variant="outline" onClick={onChangeFile}>
            Cambiar archivo
          </Button>
        </div>
        <Button type="button" disabled={selectedCount === 0} onClick={onReview}>
          Revisar
        </Button>
      </div>
    </ModalFooter>
  )
}

function ActiveSheetRows({
  rows,
  selected,
  allSelected,
  onToggleRow,
  onToggleAll,
}: {
  rows: ImportRowDto[]
  selected: Set<string>
  allSelected: boolean
  onToggleRow: (key: string) => void
  onToggleAll: () => void
}) {
  const selectable = rows.filter(isImportRowSelectable)
  return (
    <>
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Checkbox
          aria-label="Seleccionar todas las filas válidas de esta hoja"
          checked={allSelected}
          disabled={selectable.length === 0}
          onChange={onToggleAll}
        />
        Seleccionar todas las filas válidas de esta hoja
      </div>
      <SheetRows rows={rows} selected={selected} onToggleRow={onToggleRow} />
    </>
  )
}

export function TicketImportRowsStep({
  rows,
  selected,
  onToggleRow,
  onToggleSheet,
  onChangeFile,
  onReview,
  onClose,
}: {
  rows: ImportRowDto[]
  selected: Set<string>
  onToggleRow: (key: string) => void
  onToggleSheet: (sheet: ImportSheet) => void
  onChangeFile: () => void
  onReview: () => void
  onClose: () => void
}) {
  const groups = groupImportRows(rows)
  const [activeSheet, setActiveSheet] = useState<ImportSheet>(
    groups[0]?.sheet ?? 'creation',
  )
  const active =
    groups.find((group) => group.sheet === activeSheet) ?? groups[0]
  const counts = importSelectionCounts(rows, selected)
  const activeRows = active?.rows ?? []
  const selectable = activeRows.filter(isImportRowSelectable)
  const allSelected =
    selectable.length > 0 && selectable.every((row) => selected.has(row.key))
  return (
    <div className="flex flex-col gap-4">
      <RowsSummary total={rows.length} counts={counts} />
      <SheetTabs
        groups={groups}
        active={active?.sheet}
        onSelect={setActiveSheet}
      />
      {active ? (
        <ActiveSheetRows
          rows={activeRows}
          selected={selected}
          allSelected={allSelected}
          onToggleRow={onToggleRow}
          onToggleAll={() => onToggleSheet(active.sheet)}
        />
      ) : null}
      <RowsFooter
        selectedCount={selected.size}
        onChangeFile={onChangeFile}
        onReview={onReview}
        onClose={onClose}
      />
    </div>
  )
}
