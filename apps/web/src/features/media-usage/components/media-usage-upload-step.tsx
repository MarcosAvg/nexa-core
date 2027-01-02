import { Download, FileSpreadsheet, Upload } from 'lucide-react'
import { useRef } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { ModalFooter } from '@/components/shared/modal-footer'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { MediaUsageOptions } from '../schemas'

export type MediaUsageUploadStepProps = {
  options: MediaUsageOptions | null
  optionsLoading: boolean
  creationLimitDate: string
  inactivityLimitDate: string
  isDownloading: boolean
  isReading: boolean
  error: string | null
  onDownload: () => void
  onFileSelected: (file: File) => void
  onChangeCreationLimitDate: (value: string) => void
  onChangeInactivityLimitDate: (value: string) => void
  onClose: () => void
}

function UsageIntro({ options }: { options: MediaUsageOptions | null }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex size-14 items-center justify-center rounded-xl bg-info/15 text-info">
        <FileSpreadsheet aria-hidden="true" className="size-7" />
      </div>
      <p className="text-sm font-semibold">Conteo de uso de medios</p>
      {options?.mediaType ? (
        <p className="text-xs text-muted-foreground">
          Tipo configurado:{' '}
          <span className="font-medium">{options.mediaType.name}</span> · Umbral
          por defecto: {options.defaultThreshold}
        </p>
      ) : (
        <Alert>
          <div className="flex flex-col gap-0.5">
            <AlertTitle>
              Configura el tipo de medio en Estructura → Ajustes → Conteo de uso
            </AlertTitle>
            <AlertDescription>
              El conteo necesita un tipo de medio activo para cruzar los folios.
            </AlertDescription>
          </div>
        </Alert>
      )}
      <p className="text-xs text-muted-foreground">
        Usa las columnas Folio y Conteo; las fechas del archivo permiten filtrar
        por límites. El archivo no se guarda en el servidor.
      </p>
    </div>
  )
}

function UsageDateLimits({
  creationLimitDate,
  inactivityLimitDate,
  onChangeCreationLimitDate,
  onChangeInactivityLimitDate,
}: {
  creationLimitDate: string
  inactivityLimitDate: string
  onChangeCreationLimitDate: (value: string) => void
  onChangeInactivityLimitDate: (value: string) => void
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <Label htmlFor="media-usage-creation-limit">
          Fecha límite de creación o modificación (opcional)
        </Label>
        <Input
          id="media-usage-creation-limit"
          type="date"
          value={creationLimitDate}
          onChange={(event) => onChangeCreationLimitDate(event.target.value)}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="media-usage-inactivity-limit">
          Fecha límite de inactividad (opcional)
        </Label>
        <Input
          id="media-usage-inactivity-limit"
          type="date"
          value={inactivityLimitDate}
          onChange={(event) => onChangeInactivityLimitDate(event.target.value)}
        />
      </div>
    </div>
  )
}

function UploadDropzone({
  disabled,
  isDownloading,
  isReading,
  onDownload,
  onFileSelected,
}: {
  disabled: boolean
  isDownloading: boolean
  isReading: boolean
  onDownload: () => void
  onFileSelected: (file: File) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border-2 border-dashed border-border bg-card px-4 py-8 text-center shadow-xs">
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={disabled || isDownloading}
          onClick={onDownload}
        >
          <Download aria-hidden="true" />
          Descargar plantilla
        </Button>
        <Button
          type="button"
          disabled={disabled || isReading}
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
          Leyendo y procesando el archivo…
        </p>
      ) : null}
    </div>
  )
}

export function MediaUsageUploadStep({
  options,
  optionsLoading,
  creationLimitDate,
  inactivityLimitDate,
  isDownloading,
  isReading,
  error,
  onDownload,
  onFileSelected,
  onChangeCreationLimitDate,
  onChangeInactivityLimitDate,
  onClose,
}: MediaUsageUploadStepProps) {
  const unconfigured = !optionsLoading && !options?.mediaType
  return (
    <div className="flex flex-col gap-4">
      {optionsLoading ? (
        <LoadingList rows={2} />
      ) : (
        <UsageIntro options={options} />
      )}
      <UsageDateLimits
        creationLimitDate={creationLimitDate}
        inactivityLimitDate={inactivityLimitDate}
        onChangeCreationLimitDate={onChangeCreationLimitDate}
        onChangeInactivityLimitDate={onChangeInactivityLimitDate}
      />
      <UploadDropzone
        disabled={unconfigured || optionsLoading}
        isDownloading={isDownloading}
        isReading={isReading}
        onDownload={onDownload}
        onFileSelected={onFileSelected}
      />
      {error ? <ErrorAlert error={error} fallback={error} /> : null}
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
