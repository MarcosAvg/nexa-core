import { Modal } from '@/components/shared/modal'
import { useMediaUsage } from '../hooks/use-media-usage'
import {
  MediaUsageResultsStep,
  MediaUsageUploadStep,
} from './media-usage-steps'

function MediaUsageModalBody({ onClose }: { onClose: () => void }) {
  const state = useMediaUsage()
  const close = () => {
    state.reset()
    onClose()
  }
  return (
    <Modal
      open
      onClose={close}
      title="Conteo de uso de medios"
      description="Cruza un archivo de conteos con el inventario de medios de tu alcance."
      className="max-w-5xl"
      fullScreenOnMobile
    >
      {state.step === 'results' && state.preview ? (
        <MediaUsageResultsStep
          preview={state.preview}
          threshold={state.threshold}
          selectedUnitId={state.selectedUnitId}
          exporting={state.exporting}
          loading={state.loading}
          error={state.error}
          onThresholdChange={state.setThreshold}
          onUnitChange={state.setUnit}
          onImportAnother={state.reset}
          onExportXlsx={state.exportXlsx}
          onExportZip={state.exportZip}
        />
      ) : (
        <MediaUsageUploadStep
          options={state.options}
          optionsLoading={state.optionsLoading}
          creationLimitDate={state.creationLimitDate}
          inactivityLimitDate={state.inactivityLimitDate}
          isDownloading={state.templateDownloading}
          isReading={state.loading}
          error={state.error}
          onDownload={state.downloadTemplate}
          onFileSelected={state.selectFile}
          onChangeCreationLimitDate={state.setCreationLimitDate}
          onChangeInactivityLimitDate={state.setInactivityLimitDate}
          onClose={close}
        />
      )}
    </Modal>
  )
}

export function MediaUsageModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  if (!open) return null
  return <MediaUsageModalBody onClose={onClose} />
}
