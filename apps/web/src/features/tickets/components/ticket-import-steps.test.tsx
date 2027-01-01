import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

import type {
  ImportCommitResult,
  ImportRequester,
  ImportRowDto,
} from '../import-schemas'
import { TicketImportResultStep } from './ticket-import-result-step'
import { TicketImportReviewRow } from './ticket-import-review-row'
import { TicketImportReviewStep } from './ticket-import-review-step'
import { TicketImportRowsStep } from './ticket-import-rows-step'
import { TicketImportUploadStep } from './ticket-import-upload-step'

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    params,
    children,
  }: {
    to: string
    params?: { id?: string }
    children: ReactNode
  }) =>
    createElement(
      'a',
      { href: params?.id ? to.replace('$id', params.id) : to },
      children,
    ),
}))

const requesters: ImportRequester[] = [
  {
    id: 'user-1',
    fullName: 'Sofía Ramírez',
    email: 'solicitante@example.com',
    outOfScopeKeys: [],
  },
  {
    id: 'user-2',
    fullName: 'Patricia Gómez',
    email: 'gestor@example.com',
    outOfScopeKeys: [],
  },
  {
    id: 'user-3',
    fullName: 'Carlos Mendoza',
    email: 'operador@example.com',
    outOfScopeKeys: ['creation:5', 'modification:5'],
  },
]

function row(overrides: Partial<ImportRowDto> = {}): ImportRowDto {
  return {
    key: 'creation:5',
    sheet: 'creation',
    rowNumber: 5,
    status: 'ready',
    summary: 'Pérez, Ana',
    issues: [],
    candidates: [],
    details: { entries: [{ label: 'Edificio', value: 'Edificio Central' }] },
    duplicateTickets: [],
    ...overrides,
  }
}

it('muestra acciones de subida y error', () => {
  const markup = renderToStaticMarkup(
    <TicketImportUploadStep
      isDownloading={false}
      isReading={false}
      error={new Error('Archivo inválido')}
      onDownload={() => {}}
      onFileSelected={() => {}}
      onClose={() => {}}
    />,
  )
  expect(markup).toContain('Descargar plantilla')
  expect(markup).toContain('Seleccionar archivo')
  expect(markup).toContain('Archivo inválido')
})

it('muestra resumen, estado de error y revisar deshabilitado', () => {
  const rows = [
    row(),
    row({
      key: 'creation:6',
      rowNumber: 6,
      status: 'error',
      issues: [
        {
          code: 'missing_required',
          severity: 'error',
          message: 'Falta Apellidos',
        },
      ],
    }),
  ]
  const markup = renderToStaticMarkup(
    <TicketImportRowsStep
      rows={rows}
      selected={new Set()}
      onToggleRow={() => {}}
      onToggleSheet={() => {}}
      onChangeFile={() => {}}
      onReview={() => {}}
      onClose={() => {}}
    />,
  )
  expect(markup).toContain('Con error')
  expect(markup).toContain('Falta Apellidos')
  expect(markup).toMatch(/<input[^>]*disabled/)
  expect(markup).toMatch(/<button[^>]*disabled[^>]*>Revisar/)
})

it('muestra candidatos y cambios en revisión', () => {
  const needs = row({
    key: 'modification:5',
    sheet: 'modification',
    status: 'needs_resolution',
    candidates: [
      {
        id: 'person-1',
        fullName: 'Ana Pérez',
        employeeNumber: 'A-1',
        email: 'ana@example.com',
        unitName: 'Dirección',
        buildingName: 'Edificio Central',
        administrativeStatus: 'active',
      },
    ],
  })
  const changed = row({
    key: 'modification:6',
    rowNumber: 6,
    sheet: 'modification',
    status: 'ready',
    summary: 'Luis Gómez',
    details: {
      entries: [],
      changes: [{ label: 'Puesto', current: 'Guardia', next: 'Jefe' }],
      accessChanges: [
        { label: 'Tarjeta RFID', added: ['Piso 2'], removed: ['Piso 1'] },
      ],
    },
  })
  const markup = renderToStaticMarkup(
    <>
      <TicketImportReviewRow
        row={needs}
        decision={undefined}
        isBusy={false}
        onDecision={() => {}}
      />
      <TicketImportReviewRow
        row={changed}
        decision={undefined}
        isBusy={false}
        onDecision={() => {}}
      />
    </>,
  )
  expect(markup).toContain('Seleccionar persona')
  expect(markup).toContain('Ana Pérez')
  expect(markup).toContain('Guardia')
  expect(markup).toContain('Jefe')
  expect(markup).toContain('Se añadirán')
  expect(markup).toContain('Piso 2')
  expect(markup).toContain('Se quitarán')
  expect(markup).toContain('Piso 1')
})

it('deshabilita importar si no se puede confirmar o está ocupado', () => {
  const rows = [
    row({
      key: 'modification:5',
      sheet: 'modification',
      status: 'needs_resolution',
    }),
  ]
  const blocked = renderToStaticMarkup(
    <TicketImportReviewStep
      rows={rows}
      requesters={requesters}
      requesterId=""
      selected={new Set(['modification:5'])}
      decisions={{}}
      isBusy={false}
      canCommit={false}
      reportDownloading={false}
      onDecision={() => {}}
      onRequesterChange={() => {}}
      onDownloadReport={() => {}}
      onBack={() => {}}
      onCommit={() => {}}
      onClose={() => {}}
    />,
  )
  expect(blocked).toContain('Solicitante del archivo')
  expect(blocked).toContain('sin alcance en 1 fila(s)')
  expect(blocked).toContain('Importar 1 tiquets')
  expect(blocked).toMatch(/<button[^>]*disabled[^>]*>Importar 1 tiquets/)

  const busy = renderToStaticMarkup(
    <TicketImportReviewStep
      rows={[row()]}
      requesters={requesters}
      requesterId="user-2"
      selected={new Set(['creation:5'])}
      decisions={{}}
      isBusy
      canCommit
      reportDownloading={false}
      onDecision={() => {}}
      onRequesterChange={() => {}}
      onDownloadReport={() => {}}
      onBack={() => {}}
      onCommit={() => {}}
      onClose={() => {}}
    />,
  )
  expect(busy).toMatch(/<button[^>]*disabled[^>]*>Importar 1 tiquets/)
})

it('ofrece descargar el reporte de conflictos y lo deshabilita al generarlo', () => {
  const base = {
    rows: [row()],
    requesters,
    requesterId: 'user-2',
    selected: new Set(['creation:5']),
    decisions: {},
    isBusy: false,
    canCommit: true,
    onDecision: () => {},
    onRequesterChange: () => {},
    onDownloadReport: () => {},
    onBack: () => {},
    onCommit: () => {},
    onClose: () => {},
  }
  const available = renderToStaticMarkup(
    <TicketImportReviewStep {...base} reportDownloading={false} />,
  )
  expect(available).toContain('Descargar reporte de conflictos')

  const downloading = renderToStaticMarkup(
    <TicketImportReviewStep {...base} reportDownloading />,
  )
  expect(downloading).toMatch(/<button[^>]*disabled[^>]*>Generando…<\/button>/)
})

it('muestra resultado, enlace al tiquet y error de fila', () => {
  const result: ImportCommitResult = {
    created: 1,
    failed: 1,
    rows: [
      {
        key: 'creation:5',
        sheet: 'creation',
        rowNumber: 5,
        status: 'created',
        ticketId: 'ticket-1',
      },
      {
        key: 'creation:6',
        sheet: 'creation',
        rowNumber: 6,
        status: 'failed',
        message: 'Falta Apellidos',
      },
    ],
  }
  const markup = renderToStaticMarkup(
    <TicketImportResultStep
      result={result}
      onImportAnother={() => {}}
      onClose={() => {}}
    />,
  )
  expect(markup).toContain('Importación completada')
  expect(markup).toContain('Falta Apellidos')
  expect(markup).toContain('href="/tiquets/ticket-1"')
  expect(markup).toContain('Importar otro archivo')
  expect(markup).toContain('Listo')
})
