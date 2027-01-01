import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'

import { commitMediaImport, previewMediaImport } from '../api/media-import-api'
import {
  commitMediaAction,
  downloadMediaReportAction,
  downloadMediaTemplateAction,
  initialState,
  resetMediaImport,
  selectMediaFileAction,
  toggleAllReadyAction,
  toggleMediaRowAction,
  type MediaImportState,
} from './media-import-actions'

export function useMediaImport() {
  const [state, setState] = useState<MediaImportState>(() => initialState())
  const requestId = useRef(0)
  const commitLock = useRef(false)
  const queryClient = useQueryClient()
  const previewMutation = useMutation({ mutationFn: previewMediaImport })
  const commitMutation = useMutation({ mutationFn: commitMediaImport })
  const reset = () =>
    resetMediaImport({
      setState,
      requestId,
      previewMutation,
      commitMutation,
    })
  return {
    ...state,
    previewPending: previewMutation.isPending,
    commitPending: commitMutation.isPending,
    downloadTemplate: () => downloadMediaTemplateAction({ setState }),
    selectFile: (file: File) =>
      selectMediaFileAction({
        file,
        setState,
        requestId,
        previewMutation,
      }),
    toggleRow: (key: string) => toggleMediaRowAction(key, state, setState),
    toggleAllReady: () => toggleAllReadyAction(state, setState),
    downloadReport: () =>
      downloadMediaReportAction({
        state,
        setState,
        previewPending: previewMutation.isPending,
      }),
    commit: () =>
      commitMediaAction({
        state,
        setState,
        previewPending: previewMutation.isPending,
        commitPending: commitMutation.isPending,
        commitMutation,
        queryClient,
        commitLock,
        requestId,
      }),
    changeFile: reset,
    importAnother: reset,
    reset,
  }
}
