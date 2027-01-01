import type { QueryClient } from '@tanstack/react-query'
import type { Dispatch, RefObject, SetStateAction } from 'react'

import { datedExcelName, saveBlob } from '@/lib/download'
import { fileToBase64 } from '@/lib/file-to-base64'
import {
  downloadPersonnelImportConflictReport,
  downloadPersonnelImportTemplate,
} from '../api/personnel-import-api'
import type {
  PersonnelImportCommitResult,
  PersonnelImportPreview,
  PersonnelImportRow,
} from '../import-schemas'

export type PersonnelImportStep = 'upload' | 'select' | 'result'

export type PersonnelImportState = {
  step: PersonnelImportStep
  rows: PersonnelImportRow[]
  selected: Set<string>
  result: PersonnelImportCommitResult | null
  previewError: Error | null
  commitError: Error | null
  file: { name: string; base64: string } | null
  templateDownloading: boolean
  reportDownloading: boolean
}

export type SetPersonnelImportState = Dispatch<
  SetStateAction<PersonnelImportState>
>

export type PersonnelPreviewMutation = {
  mutateAsync: (input: {
    fileName: string
    fileBase64: string
  }) => Promise<PersonnelImportPreview>
  reset: () => void
}

export type PersonnelCommitMutation = {
  mutateAsync: (input: {
    fileName: string
    fileBase64: string
    selected: string[]
  }) => Promise<PersonnelImportCommitResult>
  reset: () => void
}

export function initialState(): PersonnelImportState {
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

export function resetPersonnelImport(input: {
  setState: SetPersonnelImportState
  requestId: RefObject<number>
  previewMutation: PersonnelPreviewMutation
  commitMutation: PersonnelCommitMutation
}): void {
  const { setState, requestId, previewMutation, commitMutation } = input
  requestId.current += 1
  setState(initialState())
  previewMutation.reset()
  commitMutation.reset()
}

export async function downloadPersonnelTemplateAction(input: {
  setState: SetPersonnelImportState
}): Promise<void> {
  const { setState } = input
  setState((prev) => ({ ...prev, templateDownloading: true }))
  try {
    saveBlob(
      await downloadPersonnelImportTemplate(),
      'Plantilla_Solicitudes_Nexa.xlsx',
    )
  } catch (error) {
    setState((prev) => ({ ...prev, previewError: toError(error) }))
  } finally {
    setState((prev) => ({ ...prev, templateDownloading: false }))
  }
}

export async function selectPersonnelFileAction(input: {
  file: File
  setState: SetPersonnelImportState
  requestId: RefObject<number>
  previewMutation: PersonnelPreviewMutation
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

export function togglePersonnelRowAction(
  key: string,
  state: PersonnelImportState,
  setState: SetPersonnelImportState,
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
  state: PersonnelImportState,
  setState: SetPersonnelImportState,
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

export async function downloadPersonnelReportAction(input: {
  state: PersonnelImportState
  setState: SetPersonnelImportState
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
    const blob = await downloadPersonnelImportConflictReport({
      fileName: state.file.name,
      fileBase64: state.file.base64,
      selected: [...state.selected],
    })
    saveBlob(blob, datedExcelName('Reporte_Conflictos_Importacion_Personal'))
  } catch (error) {
    setState((prev) => ({ ...prev, previewError: toError(error) }))
  } finally {
    setState((prev) => ({ ...prev, reportDownloading: false }))
  }
}

export async function commitPersonnelAction(input: {
  state: PersonnelImportState
  setState: SetPersonnelImportState
  previewPending: boolean
  commitPending: boolean
  commitMutation: PersonnelCommitMutation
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
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['personnel'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['directory'] }),
    ])
  } catch (error) {
    if (id === requestId.current) {
      setState((prev) => ({ ...prev, commitError: toError(error) }))
    }
  } finally {
    commitLock.current = false
  }
}
