import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { SignedDocument } from '../schemas'
import { SignedDocumentsPanel } from './signed-documents-panel'

const document: SignedDocument = {
  id: 'doc-1',
  personId: 'person-1',
  personName: 'Ana Pérez',
  personEmail: 'ana@example.com',
  employeeNumber: 'EMP-9',
  organizationalUnitName: 'Dirección General',
  mediaTypeName: 'Tarjeta RFID',
  mediaIdentifier: 'MED-9',
  accessMediaId: 'media-1',
  assignmentId: 'assignment-1',
  kind: 'generated',
  templateId: 'template-1',
  templateVersion: 2,
  content: {},
  fileName: 'Responsiva.pdf',
  signedAt: '2026-12-30T10:00:00.000Z',
  recordedBy: 'user-1',
  createdAt: '2026-12-30T10:00:00.000Z',
}

function renderPanel(items: SignedDocument[]): string {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <SignedDocumentsPanel documents={items} />
    </QueryClientProvider>,
  )
}

describe('SignedDocumentsPanel', () => {
  it('muestra tipo de medio, folio y fecha en cada responsiva', () => {
    const markup = renderPanel([document])
    expect(markup).toContain('Tarjeta RFID')
    expect(markup).toContain('MED-9')
    expect(markup).toContain('2026-12-30')
    expect(markup).toContain('Enviar por correo')
  })

  it('indica cuando la responsiva no tiene folio', () => {
    const markup = renderPanel([{ ...document, mediaIdentifier: null }])
    expect(markup).toContain('Sin folio')
  })
})
