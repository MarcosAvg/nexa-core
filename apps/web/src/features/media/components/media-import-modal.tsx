import { Modal } from '@/components/shared/modal'
import { useMediaImport } from '../hooks/use-media-import'
import {
  MediaImportResultStep,
  MediaImportRowsStep,
  MediaImportUploadStep,
} from './media-import-steps'

function MediaImportModalBody({
  state,
  onClose,
}: {
  state: ReturnType<typeof useMediaImport>
  onClose: () => void
}) {
  if (state.step === 'upload') {
    return (
      <MediaImportUploadStep
        isDownloading={state.templateDownloading}
        isReading={state.previewPending}
        error={state.previewError}
        onDownload={() => void state.downloadTemplate()}
        onFileSelected={(file) => void state.selectFile(file)}
        onClose={onClose}
      />
    )
  }
  if (state.step === 'select') {
    return (
      <MediaImportRowsStep
        rows={state.rows}
        selected={state.selected}
        isBusy={state.previewPending || state.commitPending}
        reportDownloading={state.reportDownloading}
        error={state.commitError ?? state.previewError}
        onToggleRow={state.toggleRow}
        onToggleAllReady={state.toggleAllReady}
        onBack={state.changeFile}
        onDownloadReport={() => void state.downloadReport()}
        onCommit={() => void state.commit()}
        onClose={onClose}
      />
    )
  }
  if (!state.result) return null
  return (
    <MediaImportResultStep
      result={state.result}
      onImportAnother={state.importAnother}
      onClose={onClose}
    />
  )
}

export function MediaImportModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const state = useMediaImport()
  const close = () => {
    if (state.commitPending) return
    state.reset()
    onClose()
  }
  return (
    <Modal
      open={open}
      onClose={close}
      title="Importar medios"
      description="Sube la plantilla de inventario para revisar y crear medios antes de confirmar."
      className="max-w-5xl"
      fullScreenOnMobile
    >
      <MediaImportModalBody state={state} onClose={close} />
    </Modal>
  )
}
