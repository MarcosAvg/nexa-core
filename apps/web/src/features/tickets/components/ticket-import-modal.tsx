import { Modal } from '@/components/shared/modal'
import { canCommitImport } from '../domain/ticket-import'
import { useTicketImport } from '../hooks/use-ticket-import'
import { TicketImportResultStep } from './ticket-import-result-step'
import { TicketImportReviewStep } from './ticket-import-review-step'
import { TicketImportRowsStep } from './ticket-import-rows-step'
import { TicketImportUploadStep } from './ticket-import-upload-step'

function ReviewModalStep({
  state,
  onClose,
}: {
  state: ReturnType<typeof useTicketImport>
  onClose: () => void
}) {
  return (
    <TicketImportReviewStep
      rows={state.rows}
      selected={state.selected}
      decisions={state.decisions}
      requesters={state.requesters}
      requesterId={state.requesterId}
      isBusy={state.previewPending || state.commitPending}
      canCommit={canCommitImport(state.rows, state.selected, state.decisions)}
      reportDownloading={state.reportDownloading}
      error={state.commitError ?? state.previewError}
      onDecision={(key, personId) => void state.setDecision(key, personId)}
      onRequesterChange={state.setRequester}
      onDownloadReport={() => void state.downloadReport()}
      onBack={state.goToSelect}
      onCommit={() => void state.commit()}
      onClose={onClose}
    />
  )
}

function ModalBody({
  state,
  onClose,
}: {
  state: ReturnType<typeof useTicketImport>
  onClose: () => void
}) {
  if (state.step === 'upload') {
    return (
      <TicketImportUploadStep
        isDownloading={state.templateDownloading}
        isReading={state.previewPending}
        canDownload={state.canDownload}
        mediaTypes={state.mediaTypes}
        selectedMediaTypeIds={state.selectedIds}
        mediaOptionsLoading={state.isLoading}
        mediaOptionsError={state.error}
        onToggleMediaType={state.toggle}
        error={state.previewError}
        onDownload={() => void state.downloadTemplate()}
        onFileSelected={(file) => void state.selectFile(file)}
        onClose={onClose}
      />
    )
  }
  if (state.step === 'select') {
    return (
      <TicketImportRowsStep
        rows={state.rows}
        selected={state.selected}
        onToggleRow={state.toggleRow}
        onToggleSheet={state.toggleSheet}
        onChangeFile={state.changeFile}
        onReview={state.goToReview}
        onClose={onClose}
      />
    )
  }
  if (state.step === 'review') {
    return <ReviewModalStep state={state} onClose={onClose} />
  }
  if (!state.result) return null
  return (
    <TicketImportResultStep
      result={state.result}
      onImportAnother={state.importAnother}
      onClose={onClose}
    />
  )
}

export function TicketImportModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const state = useTicketImport()
  const close = () => {
    if (state.commitPending) return
    state.reset()
    onClose()
  }
  return (
    <Modal
      open={open}
      onClose={close}
      title="Importar tiquets"
      description="Sube la plantilla para revisar y crear tiquets antes de confirmar."
      className="max-w-5xl"
      fullScreenOnMobile
    >
      <ModalBody state={state} onClose={close} />
    </Modal>
  )
}
