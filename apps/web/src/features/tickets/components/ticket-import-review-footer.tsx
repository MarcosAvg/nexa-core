import { ModalFooter } from '@/components/shared/modal-footer'
import { Button } from '@/components/ui/button'

function ReportButton({
  disabled,
  downloading,
  onDownload,
}: {
  disabled: boolean
  downloading: boolean
  onDownload: () => void
}) {
  return (
    <Button
      type="button"
      variant="outline"
      disabled={disabled || downloading}
      onClick={onDownload}
    >
      {downloading ? 'Generando…' : 'Descargar reporte de conflictos'}
    </Button>
  )
}

export function ReviewFooter({
  selectedCount,
  isBusy,
  canCommit,
  reportDownloading,
  onBack,
  onCommit,
  onDownloadReport,
  onClose,
}: {
  selectedCount: number
  isBusy: boolean
  canCommit: boolean
  reportDownloading: boolean
  onBack: () => void
  onCommit: () => void
  onDownloadReport: () => void
  onClose: () => void
}) {
  return (
    <ModalFooter>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={isBusy}
            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isBusy}
            onClick={onBack}
          >
            Volver
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <ReportButton
            disabled={isBusy}
            downloading={reportDownloading}
            onDownload={onDownloadReport}
          />
          <Button
            type="button"
            disabled={!canCommit || isBusy}
            onClick={onCommit}
          >
            {`Importar ${selectedCount} tiquets`}
          </Button>
        </div>
      </div>
    </ModalFooter>
  )
}
