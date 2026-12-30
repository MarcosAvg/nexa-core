import type {
  HTMLAttributes,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
} from 'react'

import { HintIcon } from '@/components/shared/hint'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

export type DataTableColumn<T> = {
  id: string
  header: ReactNode
  cell: (row: T) => ReactNode
  className?: string
  /** Oculta la columna por debajo del breakpoint indicado. */
  hideBelow?: 'sm' | 'md' | 'lg' | 'xl' | '2xl'
  align?: 'left' | 'right' | 'center'
  hint?: string
}

const hideClasses = {
  sm: 'hidden sm:table-cell',
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
  xl: 'hidden xl:table-cell',
  '2xl': 'hidden 2xl:table-cell',
} as const

const alignClasses = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
} as const

function columnClass<T>(column: DataTableColumn<T>): string | undefined {
  return cn(
    column.hideBelow ? hideClasses[column.hideBelow] : undefined,
    column.align ? alignClasses[column.align] : undefined,
    column.className,
  )
}

function HeaderCell<T>({ column }: { column: DataTableColumn<T> }) {
  const label = typeof column.header === 'string' ? column.header : column.id
  return (
    <TableHead scope="col" className={columnClass(column)}>
      <span
        className={cn(
          'inline-flex items-center gap-1',
          column.align === 'right' && 'flex-row-reverse',
        )}
      >
        {column.header}
        {column.hint ? <HintIcon hint={column.hint} label={label} /> : null}
      </span>
    </TableHead>
  )
}

function handleRowClick<T>(
  event: MouseEvent<HTMLTableRowElement>,
  row: T,
  onRowClick: (row: T) => void,
) {
  if ((event.target as HTMLElement).closest('button,a')) return
  onRowClick(row)
}

function handleRowKeyDown<T>(
  event: KeyboardEvent<HTMLTableRowElement>,
  row: T,
  onRowClick: (row: T) => void,
) {
  if (event.target !== event.currentTarget) return
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault()
  onRowClick(row)
}

/** Tabla densa para escritorio; la vista móvil de tarjetas vive en cada feature. */
export function DataTable<T>({
  columns,
  rows,
  getRowId,
  empty,
  onRowClick,
  getRowProps,
}: {
  columns: Array<DataTableColumn<T>>
  rows: T[]
  getRowId: (row: T) => string
  empty?: ReactNode
  onRowClick?: (row: T) => void
  getRowProps?: (row: T) => HTMLAttributes<HTMLTableRowElement>
}) {
  if (rows.length === 0 && empty) return <>{empty}</>

  return (
    <div className="min-w-0 overflow-x-auto rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <HeaderCell key={column.id} column={column} />
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={getRowId(row)}
              {...(getRowProps ? getRowProps(row) : {})}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={
                onRowClick
                  ? (event) => handleRowClick(event, row, onRowClick)
                  : undefined
              }
              onKeyDown={
                onRowClick
                  ? (event) => handleRowKeyDown(event, row, onRowClick)
                  : undefined
              }
              className={cn(
                'data-[dragging=true]:opacity-50 data-[over=true]:bg-muted/60',
                onRowClick &&
                  'cursor-pointer focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:outline-none',
              )}
            >
              {columns.map((column) => (
                <TableCell key={column.id} className={columnClass(column)}>
                  {column.cell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
