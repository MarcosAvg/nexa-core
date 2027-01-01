import { Modal } from '@/components/shared/modal'
import { usePersonnelImport } from '../hooks/use-personnel-import'
import {
  PersonnelImportResultStep,
  PersonnelImportRowsStep,
  PersonnelImportUploadStep,
} from './personnel-import-steps'

function PersonnelImportModalBody({
  state,
  onClose,
}: {
  state: ReturnType<typeof usePersonnelImport>
  onClose: () => void
}) {
  if (state.step === 'upload') {
    return (
      <PersonnelImportUploadStep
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
      <PersonnelImportRowsStep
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
    <PersonnelImportResultStep
      result={state.result}
      onImportAnother={state.importAnother}
      onClose={onClose}
    />
  )
}

export function PersonnelImportModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const state = usePersonnelImport()
  const close = () => {
    if (state.commitPending) return
    state.reset()
    onClose()
  }
  return (
    <Modal
      open={open}
      onClose={close}
      title="Importar personal"
      description="Sube la hoja Altas de la plantilla para revisar y crear personas antes de confirmar."
      className="max-w-5xl"
      fullScreenOnMobile
    >
      <PersonnelImportModalBody state={state} onClose={close} />
    </Modal>
  )
}
