import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import type { PersonnelGrowth } from '../schemas'
import {
  GrowthBreakdown,
  PersonnelGrowthCardView,
} from './personnel-growth-card'

const data: PersonnelGrowth = {
  startDate: '2025-02-01',
  endDate: '2025-02-28',
  minCreatedDate: '2025-01-10',
  totals: { initial: 2, final: 3, increment: 1, percent: 50 },
  byUnit: [
    {
      id: 'unit-1',
      name: 'Dirección General',
      initial: 1,
      final: 2,
      increment: 1,
      percent: 100,
      buildings: ['Edificio Central'],
    },
  ],
  byBuilding: [
    {
      id: 'building-1',
      name: 'Edificio Central',
      initial: 1,
      final: 2,
      increment: 1,
      percent: 100,
    },
  ],
  byFloor: [
    {
      buildingId: 'building-1',
      buildingName: 'Edificio Central',
      floorId: 'floor-1',
      floorName: 'Piso 1',
      initial: 1,
      final: 2,
      increment: 1,
      percent: 100,
    },
  ],
}

function renderView(overrides: {
  data?: PersonnelGrowth | null
  loading?: boolean
  error?: boolean
}) {
  return renderToStaticMarkup(
    <PersonnelGrowthCardView
      data={overrides.data ?? data}
      loading={overrides.loading ?? false}
      error={overrides.error ?? false}
      from=""
      to=""
      mediaTypeId=""
      mediaTypes={[{ id: 'type-1', name: 'Tarjeta RFID' }]}
      breakdown="unit"
      onFromChange={() => {}}
      onToChange={() => {}}
      onMediaTypeChange={() => {}}
      onBreakdownChange={() => {}}
      loadExport={async () => new Blob()}
    />,
  )
}

it('muestra título, filtros, KPIs, exportación y desglose por unidad', () => {
  const markup = renderView({})
  expect(markup).toContain('Crecimiento de plantilla')
  expect(markup).toContain('Inicial')
  expect(markup).toContain('Final')
  expect(markup).toContain('Incremento')
  expect(markup).toContain('Porcentaje')
  expect(markup).toContain('Exportar XLSX')
  expect(markup).toContain('Desde')
  expect(markup).toContain('Hasta')
  expect(markup).toContain('Tipo de medio')
  expect(markup).toContain('Tarjeta RFID')
  expect(markup).toContain('Dirección General')
  expect(markup).toContain('100.0%')
  expect(markup).toContain('50.0%')
  expect(markup).toContain(
    'Solo altas por fecha de creación; ubicación y unidad actuales.',
  )
})

it('muestra estado vacío cuando no hay datos en el desglose', () => {
  const empty = renderToStaticMarkup(<GrowthBreakdown rows={[]} />)
  expect(empty).toContain('Sin datos en el periodo.')

  const emptyView = renderView({
    data: {
      ...data,
      totals: { initial: 0, final: 0, increment: 0, percent: null },
      byUnit: [],
      byBuilding: [],
      byFloor: [],
    },
  })
  expect(emptyView).toContain('Sin datos en el periodo.')
})

it('muestra carga y error', () => {
  expect(renderView({ loading: true, data: null })).toContain(
    'Cargando crecimiento',
  )
  expect(renderView({ error: true, data: null })).toContain(
    'No se pudo cargar el crecimiento de plantilla.',
  )
})
