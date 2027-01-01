import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

import type { MediaImportCommitResult, MediaImportRow } from '../import-schemas'
import {
  MediaImportResultStep,
  MediaImportRowsStep,
  MediaImportUploadStep,
} from './media-import-steps'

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

const ready: MediaImportRow = {
  key: 'medios:5',
  rowNumber: 5,
  status: 'ready',
  mediaTypeId: 'type-1',
  mediaTypeName: 'Credencial A',
  identifier: 'MED-1',
  issues: [],
}

const failed: MediaImportRow = {
  key: 'medios:6',
  rowNumber: 6,
  status: 'error',
  mediaTypeId: null,
  mediaTypeName: 'Tipo Falso',
  identifier: null,
  issues: [
    {
      code: 'unknown_media_type',
      severity: 'error',
      message: 'No se encontró un tipo de medio activo con ese nombre',
    },
  ],
}

it('muestra subida con columnas Tipo y Folio', () => {
  const markup = renderToStaticMarkup(
    <MediaImportUploadStep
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
  expect(markup).toContain('Tipo')
  expect(markup).toContain('Folio')
  expect(markup).toContain('Archivo inválido')
})

it('muestra filas listas, conflicto y acciones de importación', () => {
  const markup = renderToStaticMarkup(
    <MediaImportRowsStep
      rows={[ready, failed]}
      selected={new Set(['medios:5'])}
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
  expect(markup).toContain('Credencial A')
  expect(markup).toContain('MED-1')
  expect(markup).toContain('Lista')
  expect(markup).toContain('Con error')
  expect(markup).toContain(
    'No se encontró un tipo de medio activo con ese nombre',
  )
  expect(markup).toMatch(/<input[^>]*type="checkbox"[^>]*disabled/)
  expect(markup).toContain('Descargar reporte de conflictos')
  expect(markup).toContain('Importar 1 medios')
})

it('deshabilita importar sin filas seleccionadas', () => {
  const markup = renderToStaticMarkup(
    <MediaImportRowsStep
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
    /<button[^>]*disabled[^>]*>Importar 0 medios<\/button>/,
  )
})

it('muestra resultado con creados, fallidos y enlace al medio', () => {
  const result: MediaImportCommitResult = {
    created: 1,
    failed: 1,
    rows: [
      {
        key: 'medios:5',
        rowNumber: 5,
        status: 'created',
        mediaId: 'media-1',
      },
      {
        key: 'medios:6',
        rowNumber: 6,
        status: 'failed',
        message: 'El tipo de medio requiere folio',
      },
    ],
  }
  const markup = renderToStaticMarkup(
    <MediaImportResultStep
      result={result}
      onImportAnother={() => {}}
      onClose={() => {}}
    />,
  )
  expect(markup).toContain('Importación completada')
  expect(markup).toContain('Creadas: 1')
  expect(markup).toContain('Fallidas: 1')
  expect(markup).toContain('El tipo de medio requiere folio')
  expect(markup).toContain('href="/medios?detailId=media-1"')
  expect(markup).toContain('Importar otro archivo')
})
