import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

import type {
  PersonnelImportCommitResult,
  PersonnelImportRow,
} from '../import-schemas'
import {
  PersonnelImportResultStep,
  PersonnelImportRowsStep,
  PersonnelImportUploadStep,
} from './personnel-import-steps'

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    search,
    children,
  }: {
    to: string
    search?: { detailId?: string }
    children: ReactNode
  }) =>
    createElement(
      'a',
      {
        href: search?.detailId ? `${to}?detailId=${search.detailId}` : to,
      },
      children,
    ),
}))

const ready: PersonnelImportRow = {
  key: 'creation:5',
  rowNumber: 5,
  status: 'ready',
  summary: 'Pérez, Ana',
  issues: [],
  candidates: [],
  details: { entries: [{ label: 'Teléfono', value: '812 020 1182' }] },
}

const failed: PersonnelImportRow = {
  key: 'creation:6',
  rowNumber: 6,
  status: 'error',
  summary: 'Ruiz, Carlos',
  issues: [
    {
      code: 'person_already_exists',
      severity: 'error',
      message: 'Ya existe una persona con datos similares',
    },
  ],
  candidates: [
    {
      id: 'person-1',
      fullName: 'Carlos Ruiz',
      employeeNumber: 'E-100',
      email: null,
      unitName: null,
      buildingName: null,
      administrativeStatus: 'active',
    },
  ],
  details: { entries: [] },
}

it('muestra acciones de subida usando la hoja Altas', () => {
  const markup = renderToStaticMarkup(
    <PersonnelImportUploadStep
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
  expect(markup).toContain('Altas')
  expect(markup).toContain('Archivo inválido')
})

it('muestra filas listas, conflicto y acciones de importación', () => {
  const markup = renderToStaticMarkup(
    <PersonnelImportRowsStep
      rows={[ready, failed]}
      selected={new Set(['creation:5'])}
      isBusy={false}
      reportDownloading={false}
      onToggleRow={() => {}}
      onToggleAllReady={() => {}}
      onBack={() => {}}
      onDownloadReport={() => {}}
      onCommit={() => {}}
      onClose={() => {}}
    />,
  )
  expect(markup).toContain('Pérez, Ana')
  expect(markup).toContain('Lista')
  expect(markup).toContain('Con error')
  expect(markup).toContain('Ya existe una persona con datos similares')
  expect(markup).toContain('Carlos Ruiz')
  expect(markup).toMatch(/<input[^>]*type="checkbox"[^>]*disabled/)
  expect(markup).toContain('Descargar reporte de conflictos')
  expect(markup).toContain('Importar 1 personas')
})

it('deshabilita importar sin filas seleccionadas', () => {
  const markup = renderToStaticMarkup(
    <PersonnelImportRowsStep
      rows={[ready, failed]}
      selected={new Set()}
      isBusy={false}
      reportDownloading={false}
      onToggleRow={() => {}}
      onToggleAllReady={() => {}}
      onBack={() => {}}
      onDownloadReport={() => {}}
      onCommit={() => {}}
      onClose={() => {}}
    />,
  )
  expect(markup).toMatch(
    /<button[^>]*disabled[^>]*>Importar 0 personas<\/button>/,
  )
})

it('muestra resultado con personas creadas, fallidas y enlace', () => {
  const result: PersonnelImportCommitResult = {
    created: 1,
    failed: 1,
    rows: [
      {
        key: 'creation:5',
        rowNumber: 5,
        status: 'created',
        personId: 'person-1',
      },
      {
        key: 'creation:6',
        rowNumber: 6,
        status: 'failed',
        message: 'Ya existe una persona con datos similares',
      },
    ],
  }
  const markup = renderToStaticMarkup(
    <PersonnelImportResultStep
      result={result}
      onImportAnother={() => {}}
      onClose={() => {}}
    />,
  )
  expect(markup).toContain('Importación completada')
  expect(markup).toContain('Creadas: 1')
  expect(markup).toContain('Fallidas: 1')
  expect(markup).toContain('Ya existe una persona con datos similares')
  expect(markup).toContain('href="/personal?detailId=person-1"')
  expect(markup).toContain('Importar otro archivo')
})
