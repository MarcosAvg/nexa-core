import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { TooltipProvider } from '@/components/ui/tooltip'
import { DataTable, type DataTableColumn } from './data-table'
import { FilterChips } from './filter-chips'

type Row = { id: string; name: string; status: string }

const rows: Row[] = [{ id: '1', name: 'Ana', status: 'Activa' }]
const columns: Array<DataTableColumn<Row>> = [
  { id: 'name', header: 'Persona', cell: (row) => row.name },
  {
    id: 'status',
    header: 'Estado',
    hideBelow: 'md',
    align: 'right',
    hint: 'Estado administrativo',
    cell: (row) => row.status,
  },
]

describe('DataTable', () => {
  it('renderiza columnas ocultables y ayuda', () => {
    const markup = renderToStaticMarkup(
      <TooltipProvider>
        <DataTable rows={rows} getRowId={(row) => row.id} columns={columns} />
      </TooltipProvider>,
    )
    expect(markup).toContain('Ana')
    expect(markup).toContain('hidden md:table-cell')
    expect(markup).toContain('text-right')
    expect(markup).toContain('Más información: Estado')
  })

  it('muestra el estado vacío en lugar de la tabla', () => {
    const markup = renderToStaticMarkup(
      <DataTable
        rows={[]}
        getRowId={(row: Row) => row.id}
        columns={columns}
        empty={<p>Sin registros</p>}
      />,
    )
    expect(markup).toContain('Sin registros')
    expect(markup).not.toContain('<table')
  })
})

describe('FilterChips', () => {
  it('no muestra nada si está vacío', () => {
    const markup = renderToStaticMarkup(
      <FilterChips
        items={[]}
        removeLabel="Quitar"
        clearLabel="Limpiar todo"
        onClear={() => undefined}
      />,
    )
    expect(markup).toBe('')
  })

  it('renderiza chips y limpiar todo', () => {
    const markup = renderToStaticMarkup(
      <FilterChips
        items={[{ key: 'status', label: 'Activo', onRemove: () => undefined }]}
        removeLabel="Quitar"
        clearLabel="Limpiar todo"
        onClear={() => undefined}
      />,
    )
    expect(markup).toContain('Activo')
    expect(markup).toContain('aria-label="Quitar Activo"')
    expect(markup).toContain('Limpiar todo')
  })
})
