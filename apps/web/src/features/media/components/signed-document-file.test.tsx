import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { SignedDocument } from '@/features/documents'
import { SignedDocumentFileView } from './signed-document-file'

const api = vi.hoisted(() => ({
  downloadSignedDocument: vi.fn(),
}))

vi.mock('@/features/documents', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/documents')>()
  return { ...actual, downloadSignedDocument: api.downloadSignedDocument }
})

const signedDocument: SignedDocument = {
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
  templateVersion: 1,
  content: {},
  fileName: 'Responsiva.pdf',
  signedAt: '2026-12-30T10:00:00.000Z',
  recordedBy: 'user-1',
  createdAt: '2026-12-30T10:00:00.000Z',
}

afterEach(() => {
  vi.clearAllMocks()
  document.body.innerHTML = ''
})

describe('SignedDocumentFileView', () => {
  it('permite enviar por correo una responsiva firmada desde la vista previa', async () => {
    api.downloadSignedDocument.mockResolvedValue(new Blob(['%PDF-1.4']))
    const originalCreate = URL.createObjectURL
    const originalRevoke = URL.revokeObjectURL
    URL.createObjectURL = () => 'blob:responsiva'
    URL.revokeObjectURL = () => {}
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const client = new QueryClient()
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <SignedDocumentFileView document={signedDocument} />
        </QueryClientProvider>,
      )
    })
    await vi.waitFor(() =>
      expect(container.textContent).toContain('Enviar por correo'),
    )
    expect(container.textContent).toContain('Descargar PDF')
    act(() => root.unmount())
    container.remove()
    URL.createObjectURL = originalCreate
    URL.revokeObjectURL = originalRevoke
  })
})
