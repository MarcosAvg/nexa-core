import type { QueryClient } from '@tanstack/react-query'
import type { Dispatch, RefObject, SetStateAction } from 'react'

import { downloadImportTemplate, fileToBase64 } from '../api/ticket-import-api'
import {
  canCommitImport,
  isImportRowSelectable,
  reconcileImportSelection,
} from '../domain/ticket-import'
import type {
  ImportCommitResult,
  ImportDecision,
  ImportDecisions,
  ImportPreviewDto,
  ImportRequester,
  ImportRowDto,
  ImportSheet,
} from '../import-schemas'

type ImportStep = 'upload' | 'select' | 'review' | 'result'

export type TicketImportState = {
  step: ImportStep
  rows: ImportRowDto[]
  requesters: ImportRequester[]
  requesterId: string
  selected: Set<string>
  decisions: ImportDecisions
  result: ImportCommitResult | null
  previewError: Error | null
  commitError: Error | null
  file: { name: string; base64: string } | null
  templateDownloading: boolean
}

type SetState = Dispatch<SetStateAction<TicketImportState>>

type PreviewMutation = {
  mutateAsync: (input: {
    fileName: string
    fileBase64: string
    decisions: ImportDecisions
  }) => Promise<ImportPreviewDto>
  reset: () => void
}

type CommitMutation = {
  mutateAsync: (input: {
    fileName: string
    fileBase64: string
    selected: string[]
    decisions: ImportDecisions
    requesterId?: string
  }) => Promise<ImportCommitResult>
  reset: () => void
}

export function initialState(): TicketImportState {
  return {
    step: 'upload',
    rows: [],
    requesters: [],
    requesterId: '',
    selected: new Set(),
    decisions: {},
    result: null,
    previewError: null,
    commitError: null,
    file: null,
    templateDownloading: false,
  }
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error('Error inesperado')
}

function triggerDownload(blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'Plantilla_Solicitudes_Nexa.xlsx'
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function resetImport(input: {
  setState: SetState
  requestId: RefObject<number>
  previewMutation: PreviewMutation
  commitMutation: CommitMutation
}): void {
  const { setState, requestId, previewMutation, commitMutation } = input
  requestId.current += 1
  setState(initialState())
  previewMutation.reset()
  commitMutation.reset()
}

export async function downloadTemplateAction(input: {
  setState: SetState
}): Promise<void> {
  const { setState } = input
  setState((prev) => ({ ...prev, templateDownloading: true }))
  try {
    triggerDownload(await downloadImportTemplate())
  } catch (error) {
    setState((prev) => ({ ...prev, previewError: toError(error) }))
  } finally {
    setState((prev) => ({ ...prev, templateDownloading: false }))
  }
}

async function runPreview(input: {
  file: { name: string; base64: string }
  decisions: ImportDecisions
  selected?: Set<string>
  setState: SetState
  requestId: RefObject<number>
  previewMutation: PreviewMutation
}): Promise<{
  rows: ImportRowDto[]
  requesters: ImportRequester[]
  selected: Set<string>
} | null> {
  const { file, decisions, selected, setState, requestId, previewMutation } =
    input
  const id = ++requestId.current
  try {
    const preview = await previewMutation.mutateAsync({
      fileName: file.name,
      fileBase64: file.base64,
      decisions,
    })
    if (id !== requestId.current) return null
    const base = selected ?? new Set(preview.rows.map((row) => row.key))
    return {
      rows: preview.rows,
      requesters: preview.requesters,
      selected: reconcileImportSelection(preview.rows, base),
    }
  } catch (error) {
    if (id === requestId.current) {
      setState((prev) => ({ ...prev, previewError: toError(error) }))
    }
    return null
  }
}

export async function selectFileAction(input: {
  file: File
  setState: SetState
  requestId: RefObject<number>
  previewMutation: PreviewMutation
}): Promise<void> {
  const { file, setState, requestId, previewMutation } = input
  const id = ++requestId.current
  setState((prev) => ({
    ...prev,
    previewError: null,
    commitError: null,
    result: null,
    decisions: {},
    requesterId: '',
  }))
  try {
    const base64 = await fileToBase64(file)
    if (id !== requestId.current) return
    const target = { name: file.name, base64 }
    const output = await runPreview({
      file: target,
      decisions: {},
      setState,
      requestId,
      previewMutation,
    })
    if (!output) return
    setState((prev) => ({
      ...prev,
      previewError: null,
      file: target,
      rows: output.rows,
      requesters: output.requesters,
      selected: output.selected,
      step: 'select',
    }))
  } catch (error) {
    setState((prev) => ({ ...prev, previewError: toError(error) }))
  }
}

export async function setDecisionAction(input: {
  key: string
  patch: Partial<ImportDecision>
  state: TicketImportState
  setState: SetState
  requestId: RefObject<number>
  previewMutation: PreviewMutation
}): Promise<void> {
  const { key, patch, state, setState, requestId, previewMutation } = input
  if (!state.file) return
  const decisions = {
    ...state.decisions,
    [key]: { ...state.decisions[key], ...patch },
  }
  setState((prev) => ({ ...prev, decisions, commitError: null }))
  const output = await runPreview({
    file: state.file,
    decisions,
    selected: state.selected,
    setState,
    requestId,
    previewMutation,
  })
  if (!output) return
  setState((prev) => ({
    ...prev,
    previewError: null,
    rows: output.rows,
    requesters: output.requesters,
    selected: output.selected,
  }))
}

export function toggleRowAction(
  key: string,
  state: TicketImportState,
  setState: SetState,
): void {
  const row = state.rows.find((item) => item.key === key)
  if (!row || !isImportRowSelectable(row)) return
  setState((prev) => {
    const next = new Set(prev.selected)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    return { ...prev, selected: next }
  })
}

export function toggleSheetState(
  prev: TicketImportState,
  sheet: ImportSheet,
): TicketImportState {
  const keys = prev.rows
    .filter((row) => row.sheet === sheet && isImportRowSelectable(row))
    .map((row) => row.key)
  const next = new Set(prev.selected)
  const allSelected = keys.length > 0 && keys.every((key) => next.has(key))
  for (const key of keys) {
    if (allSelected) next.delete(key)
    else next.add(key)
  }
  return { ...prev, selected: next }
}

export async function commitAction(input: {
  state: TicketImportState
  setState: SetState
  previewPending: boolean
  commitPending: boolean
  commitMutation: CommitMutation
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
  if (
    !state.file ||
    commitPending ||
    previewPending ||
    commitLock.current ||
    !canCommitImport(state.rows, state.selected, state.decisions)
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
      selected: [...state.selected],
      decisions: state.decisions,
      requesterId: state.requesterId || undefined,
    })
    if (id === requestId.current) {
      setState((prev) => ({ ...prev, result, step: 'result' }))
    }
    await queryClient.invalidateQueries({ queryKey: ['tickets'] })
    await queryClient.invalidateQueries({ queryKey: ['dashboard', 'tickets'] })
  } catch (error) {
    if (id === requestId.current) {
      setState((prev) => ({ ...prev, commitError: toError(error) }))
    }
  } finally {
    commitLock.current = false
  }
}
