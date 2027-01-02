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
import { useImportTemplateMedia } from './use-import-template-media'

function goToReviewState(prev: TicketImportState): TicketImportState {
  return prev.selected.size > 0 ? { ...prev, step: 'review' } : prev
}

export function useTicketImport() {
  const [state, setState] = useState<TicketImportState>(() => initialState())
  const requestId = useRef(0)
  const commitLock = useRef(false)
  const queryClient = useQueryClient()
  const previewMutation = useMutation({ mutationFn: previewTicketImport })
  const commitMutation = useMutation({ mutationFn: commitTicketImport })
  const templateMedia = useImportTemplateMedia()
  const previewPending = previewMutation.isPending
  const commitPending = commitMutation.isPending
  const mutations = { previewMutation, commitMutation }
  const reset = () => resetImport({ setState, requestId, ...mutations })
  const mediaTypeIds = templateMedia.canDownload
    ? templateMedia.selectedIds
    : undefined
  const commit = () =>
    commitAction({
      state,
      setState,
      previewPending,
      commitPending,
      commitMutation,
      queryClient,
      commitLock,
      requestId,
    })
  return {
    ...state,
    ...templateMedia,
    previewPending,
    commitPending,
    downloadTemplate: () => downloadTemplateAction({ setState, mediaTypeIds }),
    downloadReport: () =>
      downloadReportAction({ state, setState, previewPending }),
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
    goToReview: () => setState(goToReviewState),
    goToSelect: () => setState((prev) => ({ ...prev, step: 'select' })),
    commit,
    importAnother: reset,
    reset,
  }
}
