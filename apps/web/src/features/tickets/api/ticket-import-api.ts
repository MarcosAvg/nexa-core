import { apiFetch, apiFetchBlob } from '@/lib/api-client'
import {
  importCommitResultSchema,
  importPreviewSchema,
  type ImportCommitResult,
  type ImportDecisions,
  type ImportPreviewDto,
} from '../import-schemas'

export function downloadImportTemplate(): Promise<Blob> {
  return apiFetchBlob('/api/tickets/import/template')
}

export function downloadImportConflictReport(input: {
  fileName: string
  fileBase64: string
  decisions: ImportDecisions
  selected: string[]
}): Promise<Blob> {
  return apiFetchBlob('/api/tickets/import/conflict-report', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function previewTicketImport(input: {
  fileName: string
  fileBase64: string
  decisions: ImportDecisions
}): Promise<ImportPreviewDto> {
  const data = await apiFetch<unknown>('/api/tickets/import/preview', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return importPreviewSchema.parse(data)
}

export async function commitTicketImport(input: {
  fileName: string
  fileBase64: string
  selected: string[]
  decisions: ImportDecisions
  requesterId?: string
}): Promise<ImportCommitResult> {
  const data = await apiFetch<unknown>('/api/tickets/import/commit', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return importCommitResultSchema.parse(data)
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const comma = result.indexOf(',')
      resolve(comma >= 0 ? result.slice(comma + 1) : result)
    }
    reader.onerror = () => {
      reject(reader.error ?? new Error('No se pudo leer el archivo'))
    }
    reader.readAsDataURL(file)
  })
}
