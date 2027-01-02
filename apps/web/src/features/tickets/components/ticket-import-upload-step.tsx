import { useRef } from 'react'
import { Download, FileSpreadsheet, Upload } from 'lucide-react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { ModalFooter } from '@/components/shared/modal-footer'
import { Button } from '@/components/ui/button'
import {
  TicketImportMediaSelector,
  type TicketImportMediaType,
} from './ticket-import-media-selector'

function UploadIntro() {
  return (
    <>
      <div className="flex size-14 items-center justify-center rounded-xl bg-info/15 text-info">
        <FileSpreadsheet aria-hidden="true" className="size-7" />
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold">
          Selecciona la plantilla completada
        </p>
        <p className="text-xs text-muted-foreground">
          Solo archivos .xlsx generados con la plantilla actual.
        </p>
      </div>
    </>
  )
}

function UploadDropzone({
  isDownloading,
  isReading,
  canDownload,
  onDownload,
  onFileSelected,
}: {
  isDownloading: boolean
  isReading: boolean
  canDownload: boolean
  onDownload: () => void
  onFileSelected: (file: File) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border-2 border-dashed border-border bg-card px-4 py-10 text-center shadow-xs">
      <UploadIntro />
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={isDownloading || !canDownload}
          onClick={onDownload}
        >
          <Download aria-hidden="true" />
          Descargar plantilla
        </Button>
        <Button
          type="button"
          disabled={isReading}
          onClick={() => inputRef.current?.click()}
        >
          <Upload aria-hidden="true" />
          Seleccionar archivo
        </Button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFileSelected(file)
          event.target.value = ''
        }}
      />
      {isReading ? (
        <p role="status" className="text-xs text-muted-foreground">
          Leyendo y validando la plantilla…
        </p>
      ) : null}
    </div>
  )
}

export function TicketImportUploadStep({
  isDownloading,
  isReading,
  canDownload = true,
  mediaTypes = [],
  selectedMediaTypeIds = [],
  mediaOptionsLoading = false,
  mediaOptionsError = null,
  onToggleMediaType = () => {},
  error,
  onDownload,
  onFileSelected,
  onClose,
}: {
  isDownloading: boolean
  isReading: boolean
  canDownload?: boolean
  mediaTypes?: TicketImportMediaType[]
  selectedMediaTypeIds?: string[]
  mediaOptionsLoading?: boolean
  mediaOptionsError?: Error | null
  onToggleMediaType?: (id: string) => void
  error?: Error | null
  onDownload: () => void
  onFileSelected: (file: File) => void
  onClose: () => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <UploadDropzone
        isDownloading={isDownloading}
        isReading={isReading}
        canDownload={canDownload}
        onDownload={onDownload}
        onFileSelected={onFileSelected}
      />
      <TicketImportMediaSelector
        mediaTypes={mediaTypes}
        selectedIds={selectedMediaTypeIds}
        isLoading={mediaOptionsLoading}
        error={mediaOptionsError}
        disabled={isDownloading}
        onToggle={onToggleMediaType}
      />
      {error ? <ErrorAlert error={error} fallback={error.message} /> : null}
      <ModalFooter>
        <div className="flex justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </ModalFooter>
    </div>
  )
}
