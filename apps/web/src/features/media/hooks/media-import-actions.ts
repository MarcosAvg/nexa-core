import type { QueryClient } from '@tanstack/react-query'
import type { Dispatch, RefObject, SetStateAction } from 'react'

import { datedExcelName, saveBlob } from '@/lib/download'
import { fileToBase64 } from '@/lib/file-to-base64'
import {
  downloadMediaImportConflictReport,
  downloadMediaImportTemplate,
} from '../api/media-import-api'
import type {
  MediaImportCommitResult,
  MediaImportPreview,
  MediaImportRow,
} from '../import-schemas'

export type MediaImportStep = 'upload' | 'select' | 'result'

export type MediaImportState = {
  step: MediaImportStep
  rows: MediaImportRow[]
  selected: Set<string>
  result: MediaImportCommitResult | null
  previewError: Error | null
  commitError: Error | null
  file: { name: string; base64: string } | null
  templateDownloading: boolean
  reportDownloading: boolean
}

export type SetMediaImportState = Dispatch<SetStateAction<MediaImportState>>

export type MediaPreviewMutation = {
  mutateAsync: (input: {
    fileName: string
    fileBase64: string
  }) => Promise<MediaImportPreview>
  reset: () => void
}

export type MediaCommitMutation = {
  mutateAsync: (input: {
    fileName: string
    fileBase64: string
    selected: string[]
  }) => Promise<MediaImportCommitResult>
  reset: () => void
}

export function initialState(): MediaImportState {
  return {
    step: 'upload',
    rows: [],
    selected: new Set(),
    result: null,
    previewError: null,
    commitError: null,
    file: null,
    templateDownloading: false,
    reportDownloading: false,
  }
}

export function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error('Error inesperado')
}

export function resetMediaImport(input: {
  setState: SetMediaImportState
  requestId: RefObject<number>
  previewMutation: MediaPreviewMutation
  commitMutation: MediaCommitMutation
}): void {
  const { setState, requestId, previewMutation, commitMutation } = input
  requestId.current += 1
  setState(initialState())
  previewMutation.reset()
  commitMutation.reset()
}

export async function downloadMediaTemplateAction(input: {
  setState: SetMediaImportState
}): Promise<void> {
  const { setState } = input
  setState((prev) => ({ ...prev, templateDownloading: true }))
  try {
    saveBlob(
      await downloadMediaImportTemplate(),
      'Plantilla_Medios_Inventario.xlsx',
    )
  } catch (error) {
    setState((prev) => ({ ...prev, previewError: toError(error) }))
  } finally {
    setState((prev) => ({ ...prev, templateDownloading: false }))
  }
}

export async function selectMediaFileAction(input: {
  file: File
  setState: SetMediaImportState
  requestId: RefObject<number>
  previewMutation: MediaPreviewMutation
}): Promise<void> {
  const { file, setState, requestId, previewMutation } = input
  const id = ++requestId.current
  setState((prev) => ({
    ...prev,
    previewError: null,
    commitError: null,
    result: null,
  }))
  try {
    const base64 = await fileToBase64(file)
    if (id !== requestId.current) return
    const preview = await previewMutation.mutateAsync({
      fileName: file.name,
      fileBase64: base64,
    })
    if (id !== requestId.current) return
    const selected = new Set(
      preview.rows
        .filter((row) => row.status === 'ready')
        .map((row) => row.key),
    )
    setState((prev) => ({
      ...prev,
      previewError: null,
      file: { name: file.name, base64 },
      rows: preview.rows,
      selected,
      step: 'select',
    }))
  } catch (error) {
    if (id === requestId.current) {
      setState((prev) => ({ ...prev, previewError: toError(error) }))
    }
  }
}

export function toggleMediaRowAction(
  key: string,
  state: MediaImportState,
  setState: SetMediaImportState,
): void {
  const row = state.rows.find((item) => item.key === key)
  if (!row || row.status !== 'ready') return
  setState((prev) => {
    const next = new Set(prev.selected)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    return { ...prev, selected: next }
  })
}

export function toggleAllReadyAction(
  state: MediaImportState,
  setState: SetMediaImportState,
): void {
  const keys = state.rows
    .filter((row) => row.status === 'ready')
    .map((row) => row.key)
  if (keys.length === 0) return
  setState((prev) => {
    const next = new Set(prev.selected)
    const allSelected = keys.every((key) => next.has(key))
    for (const key of keys) {
      if (allSelected) next.delete(key)
      else next.add(key)
    }
    return { ...prev, selected: next }
  })
}

export async function downloadMediaReportAction(input: {
  state: MediaImportState
  setState: SetMediaImportState
  previewPending: boolean
}): Promise<void> {
  const { state, setState, previewPending } = input
  if (!state.file || state.reportDownloading || previewPending) return
  setState((prev) => ({
    ...prev,
    reportDownloading: true,
    previewError: null,
  }))
  try {
    const blob = await downloadMediaImportConflictReport({
      fileName: state.file.name,
      fileBase64: state.file.base64,
      selected: [...state.selected],
    })
    saveBlob(blob, datedExcelName('Reporte_Conflictos_Importacion_Medios'))
  } catch (error) {
    setState((prev) => ({ ...prev, previewError: toError(error) }))
  } finally {
    setState((prev) => ({ ...prev, reportDownloading: false }))
  }
}

export async function commitMediaAction(input: {
  state: MediaImportState
  setState: SetMediaImportState
  previewPending: boolean
  commitPending: boolean
  commitMutation: MediaCommitMutation
  queryClient: QueryClient
  commitLock: RefObject<boolean>
  requestId: RefObject<number>
}): Promise<void> {
  const {
    state,
    setState,
    previewPending,
    commitPending,
    commitMutation,
    queryClient,
    commitLock,
    requestId,
  } = input
  const keys = [...state.selected].filter((key) =>
    state.rows.some((row) => row.key === key && row.status === 'ready'),
  )
  if (
    !state.file ||
    commitPending ||
    previewPending ||
    commitLock.current ||
    keys.length === 0
  ) {
    return
  }
  commitLock.current = true
  const id = requestId.current
  setState((prev) => ({ ...prev, commitError: null }))
  try {
    const result = await commitMutation.mutateAsync({
      fileName: state.file.name,
      fileBase64: state.file.base64,
      selected: keys,
    })
    if (id === requestId.current) {
      setState((prev) => ({ ...prev, result, step: 'result' }))
    }
    await queryClient.invalidateQueries({ queryKey: ['media'] })
  } catch (error) {
    if (id === requestId.current) {
      setState((prev) => ({ ...prev, commitError: toError(error) }))
    }
  } finally {
    commitLock.current = false
  }
}
