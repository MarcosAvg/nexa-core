import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'

import {
  commitPersonnelImport,
  previewPersonnelImport,
} from '../api/personnel-import-api'
import {
  commitPersonnelAction,
  downloadPersonnelReportAction,
  downloadPersonnelTemplateAction,
  initialState,
  resetPersonnelImport,
  selectPersonnelFileAction,
  toggleAllReadyAction,
  togglePersonnelRowAction,
  type PersonnelImportState,
} from './personnel-import-actions'

export function usePersonnelImport() {
  const [state, setState] = useState<PersonnelImportState>(() => initialState())
  const requestId = useRef(0)
  const commitLock = useRef(false)
  const queryClient = useQueryClient()
  const previewMutation = useMutation({ mutationFn: previewPersonnelImport })
  const commitMutation = useMutation({ mutationFn: commitPersonnelImport })
  const reset = () =>
    resetPersonnelImport({
      setState,
      requestId,
      previewMutation,
      commitMutation,
    })
  return {
    ...state,
    previewPending: previewMutation.isPending,
    commitPending: commitMutation.isPending,
    downloadTemplate: () => downloadPersonnelTemplateAction({ setState }),
    selectFile: (file: File) =>
      selectPersonnelFileAction({
        file,
        setState,
        requestId,
        previewMutation,
      }),
    toggleRow: (key: string) => togglePersonnelRowAction(key, state, setState),
    toggleAllReady: () => toggleAllReadyAction(state, setState),
    downloadReport: () =>
      downloadPersonnelReportAction({
        state,
        setState,
        previewPending: previewMutation.isPending,
      }),
    commit: () =>
      commitPersonnelAction({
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
