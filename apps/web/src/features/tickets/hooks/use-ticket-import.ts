import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'

import {
  commitTicketImport,
  previewTicketImport,
} from '../api/ticket-import-api'
import {
  commitAction,
  initialState,
  resetImport,
  selectFileAction,
  setDecisionAction,
  toggleRowAction,
  toggleSheetState,
  type TicketImportState,
} from './ticket-import-actions'
import {
  downloadReportAction,
  downloadTemplateAction,
} from './ticket-import-downloads'

export function useTicketImport() {
  const [state, setState] = useState<TicketImportState>(() => initialState())
  const requestId = useRef(0)
  const commitLock = useRef(false)
  const queryClient = useQueryClient()
  const previewMutation = useMutation({ mutationFn: previewTicketImport })
  const commitMutation = useMutation({ mutationFn: commitTicketImport })
  const mutations = { previewMutation, commitMutation }
  const reset = () => resetImport({ setState, requestId, ...mutations })
  return {
    ...state,
    previewPending: previewMutation.isPending,
    commitPending: commitMutation.isPending,
    downloadTemplate: () => downloadTemplateAction({ setState }),
    downloadReport: () =>
      downloadReportAction({
        state,
        setState,
        previewPending: previewMutation.isPending,
      }),
    selectFile: (file: File) =>
      selectFileAction({ file, setState, requestId, previewMutation }),
    changeFile: reset,
    toggleRow: (key: string) => toggleRowAction(key, state, setState),
    toggleSheet: (sheet: Parameters<typeof toggleSheetState>[1]) =>
      setState((prev) => toggleSheetState(prev, sheet)),
    setDecision: (key: string, personId: string) =>
      setDecisionAction({
        key,
        patch: { targetPersonId: personId },
        state,
        setState,
        requestId,
        previewMutation,
      }),
    setRequester: (requesterId: string) =>
      setState((prev) => ({ ...prev, requesterId, commitError: null })),
    goToReview: () =>
      setState((prev) =>
        prev.selected.size > 0 ? { ...prev, step: 'review' } : prev,
      ),
    goToSelect: () => setState((prev) => ({ ...prev, step: 'select' })),
    commit: () =>
      commitAction({
        state,
        setState,
        previewPending: previewMutation.isPending,
        commitPending: commitMutation.isPending,
        commitMutation,
        queryClient,
        commitLock,
        requestId,
      }),
    importAnother: reset,
    reset,
  }
}
