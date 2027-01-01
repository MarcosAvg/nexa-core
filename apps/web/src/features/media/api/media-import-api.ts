import { apiFetch, apiFetchBlob } from '@/lib/api-client'
import {
  mediaImportCommitResultSchema,
  mediaImportPreviewSchema,
  type MediaImportCommitResult,
  type MediaImportPreview,
} from '../import-schemas'

export function downloadMediaImportTemplate(): Promise<Blob> {
  return apiFetchBlob('/api/access-media/import/template')
}

export function downloadMediaImportConflictReport(input: {
  fileName: string
  fileBase64: string
  selected: string[]
}): Promise<Blob> {
  return apiFetchBlob('/api/access-media/import/report', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function previewMediaImport(input: {
  fileName: string
  fileBase64: string
}): Promise<MediaImportPreview> {
  const data = await apiFetch<unknown>('/api/access-media/import/preview', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return mediaImportPreviewSchema.parse(data)
}

export async function commitMediaImport(input: {
  fileName: string
  fileBase64: string
  selected: string[]
}): Promise<MediaImportCommitResult> {
  const data = await apiFetch<unknown>('/api/access-media/import/commit', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return mediaImportCommitResultSchema.parse(data)
}
