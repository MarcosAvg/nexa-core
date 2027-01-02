import { apiFetch, apiFetchBlob } from '@/lib/api-client'
import {
  mediaUsageOptionsSchema,
  mediaUsagePreviewSchema,
  type MediaUsageOptions,
  type MediaUsagePreview,
} from '../schemas'

export type MediaUsageInput = {
  fileName: string
  fileBase64: string
  threshold?: number
  creationLimitDate?: string
  inactivityLimitDate?: string
}

export type MediaUsageExportInput = MediaUsageInput & {
  organizationalUnitId?: string
}

export async function fetchMediaUsageOptions(): Promise<MediaUsageOptions> {
  const data = await apiFetch<unknown>('/api/media-usage/options')
  return mediaUsageOptionsSchema.parse(data)
}

export function downloadMediaUsageTemplate(): Promise<Blob> {
  return apiFetchBlob('/api/media-usage/template')
}

export async function previewMediaUsage(
  input: MediaUsageInput,
): Promise<MediaUsagePreview> {
  const data = await apiFetch<unknown>('/api/media-usage/preview', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return mediaUsagePreviewSchema.parse(data)
}

export function exportMediaUsage(input: MediaUsageExportInput): Promise<Blob> {
  return apiFetchBlob('/api/media-usage/export', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function exportMediaUsageZip(input: MediaUsageInput): Promise<Blob> {
  return apiFetchBlob('/api/media-usage/export/zip', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
