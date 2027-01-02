import type { Dispatch, RefObject, SetStateAction } from 'react'
import { toast } from 'sonner'

import { apiErrorMessage } from '@/lib/api-error'
import { datedExportName, saveBlob } from '@/lib/download'
import { fileToBase64 } from '@/lib/file-to-base64'
import {
  downloadMediaUsageTemplate,
  exportMediaUsage,
  exportMediaUsageZip,
  previewMediaUsage,
  type MediaUsageInput,
} from '../api/media-usage-api'
import type { MediaUsagePreview } from '../schemas'

type UsageFile = { name: string; base64: string }
export type UsageExportKind = 'xlsx' | 'zip'

export type MediaUsageState = {
  step: 'idle' | 'results'
  file: UsageFile | null
  preview: MediaUsagePreview | null
  threshold: number | null
  selectedUnitId: string
  creationLimitDate: string
  inactivityLimitDate: string
  loading: boolean
  error: string | null
  exporting: UsageExportKind | null
  templateDownloading: boolean
}

export type SetMediaUsageState = Dispatch<SetStateAction<MediaUsageState>>

const MAX_THRESHOLD = 10000

export function initialUsageState(): MediaUsageState {
  return {
    step: 'idle',
    file: null,
    preview: null,
    threshold: null,
    selectedUnitId: '',
    creationLimitDate: '',
    inactivityLimitDate: '',
    loading: false,
    error: null,
    exporting: null,
    templateDownloading: false,
  }
}

export function resetUsageState(input: {
  setState: SetMediaUsageState
  requestId: RefObject<number>
}): void {
  input.requestId.current += 1
  input.setState(initialUsageState())
}

function toMessage(error: unknown, fallback: string): string {
  return apiErrorMessage(error, fallback)
}

function usagePayload(input: {
  state: MediaUsageState
  file: UsageFile
  threshold: number | null
}): MediaUsageInput {
  const { state, file, threshold } = input
  return {
    fileName: file.name,
    fileBase64: file.base64,
    ...(threshold !== null ? { threshold } : {}),
    ...(state.creationLimitDate
      ? { creationLimitDate: state.creationLimitDate }
      : {}),
    ...(state.inactivityLimitDate
      ? { inactivityLimitDate: state.inactivityLimitDate }
      : {}),
  }
}

async function runPreviewAction(input: {
  state: MediaUsageState
  setState: SetMediaUsageState
  requestId: RefObject<number>
  file: UsageFile
  threshold: number | null
}): Promise<void> {
  const { state, setState, requestId, file, threshold } = input
  const id = ++requestId.current
  setState((prev) => ({ ...prev, loading: true, error: null }))
  try {
    const result = await previewMediaUsage(
      usagePayload({ state, file, threshold }),
    )
    if (id !== requestId.current) return
    setState((prev) => ({
      ...prev,
      preview: result,
      threshold: threshold ?? result.threshold,
      step: 'results',
    }))
  } catch (error) {
    if (id === requestId.current) {
      setState((prev) => ({
        ...prev,
        error: toMessage(error, 'No se pudo procesar el archivo'),
      }))
    }
  } finally {
    if (id === requestId.current) {
      setState((prev) => ({ ...prev, loading: false }))
    }
  }
}

export async function selectUsageFileAction(input: {
  state: MediaUsageState
  setState: SetMediaUsageState
  requestId: RefObject<number>
  file: File
}): Promise<void> {
  const { state, setState, requestId, file } = input
  setState((prev) => ({ ...prev, error: null }))
  try {
    const base64 = await fileToBase64(file)
    const next = { name: file.name, base64 }
    setState((prev) => ({ ...prev, file: next }))
    await runPreviewAction({
      state,
      setState,
      requestId,
      file: next,
      threshold: state.threshold,
    })
  } catch (error) {
    setState((prev) => ({
      ...prev,
      error: toMessage(error, 'No se pudo leer el archivo'),
    }))
  }
}

function normalizeThreshold(threshold: number | null): number | null {
  if (threshold === null) return null
  if (
    !Number.isInteger(threshold) ||
    threshold < 0 ||
    threshold > MAX_THRESHOLD
  ) {
    return null
  }
  return threshold
}

export function changeThresholdAction(input: {
  state: MediaUsageState
  setState: SetMediaUsageState
  requestId: RefObject<number>
  threshold: number | null
}): void {
  const { state, setState, requestId, threshold } = input
  const normalized = normalizeThreshold(threshold)
  if (!state.file) {
    requestId.current += 1
    setState((prev) => ({
      ...prev,
      threshold: normalized,
      loading: false,
      error: null,
    }))
    return
  }
  if (normalized !== null && normalized === state.preview?.threshold) {
    requestId.current += 1
    setState((prev) => ({
      ...prev,
      threshold: normalized,
      loading: false,
      error: null,
    }))
    return
  }
  setState((prev) => ({ ...prev, threshold: normalized }))
  void runPreviewAction({
    state,
    setState,
    requestId,
    file: state.file,
    threshold: normalized,
  })
}

export async function downloadUsageTemplateAction(input: {
  state: MediaUsageState
  setState: SetMediaUsageState
}): Promise<void> {
  const { state, setState } = input
  if (state.templateDownloading) return
  setState((prev) => ({ ...prev, templateDownloading: true, error: null }))
  try {
    const blob = await downloadMediaUsageTemplate()
    saveBlob(blob, 'Plantilla_Conteo_Uso_Medios.xlsx')
  } catch (error) {
    setState((prev) => ({
      ...prev,
      error: toMessage(error, 'No se pudo descargar la plantilla'),
    }))
  } finally {
    setState((prev) => ({ ...prev, templateDownloading: false }))
  }
}

export async function exportUsageAction(input: {
  state: MediaUsageState
  setState: SetMediaUsageState
  kind: UsageExportKind
}): Promise<void> {
  const { state, setState, kind } = input
  if (!state.file || !state.preview || state.exporting) return
  setState((prev) => ({ ...prev, exporting: kind, error: null }))
  try {
    const payload = usagePayload({
      state,
      file: state.file,
      threshold: state.threshold,
    })
    const blob =
      kind === 'zip'
        ? await exportMediaUsageZip(payload)
        : await exportMediaUsage({
            ...payload,
            ...(state.selectedUnitId
              ? { organizationalUnitId: state.selectedUnitId }
              : {}),
          })
    saveBlob(blob, datedExportName(`Uso_${state.preview.mediaType.name}`, kind))
    toast.success(
      kind === 'zip' ? 'ZIP de uso exportado' : 'XLSX de uso exportado',
    )
  } catch (error) {
    const message = toMessage(error, 'No se pudo exportar el conteo de uso')
    setState((prev) => ({ ...prev, error: message }))
    toast.error(message)
  } finally {
    setState((prev) => ({ ...prev, exporting: null }))
  }
}
