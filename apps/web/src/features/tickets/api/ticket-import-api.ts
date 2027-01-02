import { apiFetch, apiFetchBlob } from '@/lib/api-client'
import {
  importCommitResultSchema,
  importPreviewSchema,
  importTemplateOptionsSchema,
  type ImportCommitResult,
  type ImportDecisions,
  type ImportPreviewDto,
  type ImportTemplateOptions,
} from '../import-schemas'

export async function fetchTicketImportOptions(): Promise<ImportTemplateOptions> {
  const data = await apiFetch<unknown>('/api/tickets/import/options')
  return importTemplateOptionsSchema.parse(data)
}

export function downloadImportTemplate(
  mediaTypeIds: string[] = [],
): Promise<Blob> {
  const params = new URLSearchParams()
  for (const id of mediaTypeIds) params.append('mediaTypeId', id)
  const query = params.size > 0 ? `?${params.toString()}` : ''
  return apiFetchBlob(`/api/tickets/import/template${query}`)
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
export { fileToBase64 } from '@/lib/file-to-base64'
