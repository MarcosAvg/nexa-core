import { apiFetch, apiFetchBlob } from '@/lib/api-client'
import {
  personnelImportCommitResultSchema,
  personnelImportPreviewSchema,
  type PersonnelImportCommitResult,
  type PersonnelImportPreview,
} from '../import-schemas'

export function downloadPersonnelImportTemplate(): Promise<Blob> {
  return apiFetchBlob('/api/personnel/import/template')
}

export function downloadPersonnelImportConflictReport(input: {
  fileName: string
  fileBase64: string
  selected: string[]
}): Promise<Blob> {
  return apiFetchBlob('/api/personnel/import/report', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function previewPersonnelImport(input: {
  fileName: string
  fileBase64: string
}): Promise<PersonnelImportPreview> {
  const data = await apiFetch<unknown>('/api/personnel/import/preview', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return personnelImportPreviewSchema.parse(data)
}

export async function commitPersonnelImport(input: {
  fileName: string
  fileBase64: string
  selected: string[]
}): Promise<PersonnelImportCommitResult> {
  const data = await apiFetch<unknown>('/api/personnel/import/commit', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return personnelImportCommitResultSchema.parse(data)
}
