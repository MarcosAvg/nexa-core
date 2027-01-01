import { RefreshCw, ScanLine } from 'lucide-react'
import { useState, type RefObject } from 'react'

import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { cn } from '@/lib/utils'

import type { ScanFeedback } from '../domain/scan-feedback'
import { useQrCamera } from '../hooks/use-qr-camera'
import { useScanPassController } from '../hooks/use-scan-pass'
import type { ProvisionalOptions } from '../schemas'
import { ScanCameraView } from './scan-camera-view'
import { ScanSidePanel } from './scan-side-panel'

const BUILDING_STORAGE_KEY = 'nexa:provisional-access:building'

function readStoredBuilding(): string {
  try {
    return window.localStorage.getItem(BUILDING_STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

function writeStoredBuilding(id: string): void {
  try {
    window.localStorage.setItem(BUILDING_STORAGE_KEY, id)
  } catch {
    // sin almacenamiento local: la selección vive solo en la sesión
  }
}

function activeBuildings(options: ProvisionalOptions) {
  return options.buildings.filter(
    (building) =>
      building.isActive && building.referenceMediaTypeIds.length > 0,
  )
}

function panelClasses(feedback: ScanFeedback | null, processing: boolean) {
  if (feedback?.tone === 'success') return 'border-success bg-success/5'
  if (feedback?.tone === 'warning') return 'border-warning bg-warning/10'
  if (feedback?.tone === 'danger') return 'border-destructive bg-destructive/5'
  if (processing) return 'border-info bg-info/5'
  return 'border-border bg-card'
}

function statusText(input: {
  feedback: ScanFeedback | null
  processing: boolean
  paused: boolean
  cameraError: string
  hasBuilding: boolean
}): string {
  if (input.cameraError) return 'No se pudo iniciar la cámara'
  if (input.processing) return 'Validando QR...'
  if (input.feedback) return input.feedback.title
  if (input.paused) return 'Lectura en pausa'
  if (!input.hasBuilding) {
    return 'Verificación externa disponible; configura un edificio para pases internos'
  }
  return 'Apunta el código QR dentro del marco'
}

type PanelHeaderProps = {
  buildings: ProvisionalOptions['buildings']
  building: string
  onSelectBuilding: (id: string) => void
  cameraError: string
  onRetry: () => void
  status: string
}

function PanelHeader(props: PanelHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="flex items-center gap-2">
        <div className="rounded-lg bg-primary/10 p-1.5 text-primary">
          <ScanLine aria-hidden="true" className="size-4" />
        </div>
        <div>
          <p className="text-sm font-bold">Escáner QR</p>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {props.status}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        {props.buildings.length > 0 ? (
          <div className="flex flex-col gap-1">
            <label
              htmlFor="scan-building"
              className="text-xs font-medium text-muted-foreground"
            >
              Edificio de ingreso
            </label>
            <Select
              id="scan-building"
              className="min-h-11 min-w-48"
              value={props.building}
              onChange={(event) => props.onSelectBuilding(event.target.value)}
            >
              {props.buildings.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
        {props.cameraError ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={props.onRetry}
          >
            <RefreshCw aria-hidden="true" />
            Reintentar cámara
          </Button>
        ) : null}
      </div>
    </div>
  )
}

function resolveBuilding(
  buildings: ProvisionalOptions['buildings'],
  storedId: string,
): string {
  for (const item of buildings) {
    if (item.id === storedId) return item.id
  }
  return buildings[0]?.id ?? ''
}

function useBuildingSelection(buildings: ProvisionalOptions['buildings']) {
  const [storedId, setStoredId] = useState(readStoredBuilding)
  const building = resolveBuilding(buildings, storedId)
  function selectBuilding(id: string) {
    setStoredId(id)
    writeStoredBuilding(id)
  }
  return { building, selectBuilding }
}

function isScanningPaused(
  paused: boolean,
  processing: boolean,
  feedback: ScanFeedback | null,
): boolean {
  if (paused || processing || feedback) return true
  return false
}

type ContentProps = {
  buildings: ProvisionalOptions['buildings']
  building: string
  selectBuilding: (id: string) => void
  status: string
  feedback: ScanFeedback | null
  processing: boolean
  paused: boolean
  cameraError: string
  retry: () => void
  videoRef: RefObject<HTMLVideoElement | null>
  manualToken: string
  setManualToken: (value: string) => void
  onSubmitManual: () => void
}

function ScanPanelContent(props: ContentProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-2xl border-2 p-4 transition-colors',
        panelClasses(props.feedback, props.processing),
      )}
    >
      <PanelHeader
        buildings={props.buildings}
        building={props.building}
        onSelectBuilding={props.selectBuilding}
        cameraError={props.cameraError}
        onRetry={props.retry}
        status={props.status}
      />
      {props.buildings.length === 0 ? (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          No hay edificios con medios de referencia configurados: puedes
          verificar QR de Mi Oficina, pero los pases internos requieren un
          edificio de referencia.
        </p>
      ) : null}
      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2">
        <ScanCameraView
          videoRef={props.videoRef}
          error={props.cameraError}
          processing={props.processing}
          showGuide={!props.processing && !props.feedback && !props.paused}
          onRetry={props.retry}
        />
        <ScanSidePanel
          feedback={props.feedback}
          processing={props.processing}
          manualToken={props.manualToken}
          setManualToken={props.setManualToken}
          onSubmitManual={props.onSubmitManual}
        />
      </div>
    </div>
  )
}

export function ScanPassPanel({
  options,
  initialToken,
  paused = false,
  onTokenHandled,
}: {
  options: ProvisionalOptions
  initialToken?: string
  paused?: boolean
  onTokenHandled?: () => void
}) {
  const buildings = activeBuildings(options)
  const { building, selectBuilding } = useBuildingSelection(buildings)
  const [manualToken, setManualToken] = useState('')
  const controller = useScanPassController({
    building,
    initialToken,
    onTokenHandled,
  })
  const { feedback, processing } = controller
  const {
    videoRef,
    error: cameraError,
    retry,
  } = useQrCamera({
    enabled: true,
    paused: isScanningPaused(paused, processing, feedback),
    onCode: controller.scanToken,
  })

  function submitManual() {
    const token = manualToken.trim()
    if (!token) return
    setManualToken('')
    controller.scanToken(token)
  }

  return (
    <ScanPanelContent
      buildings={buildings}
      building={building}
      selectBuilding={selectBuilding}
      status={statusText({
        feedback,
        processing,
        paused,
        cameraError,
        hasBuilding: Boolean(building),
      })}
      feedback={feedback}
      processing={processing}
      paused={paused}
      cameraError={cameraError}
      retry={retry}
      videoRef={videoRef}
      manualToken={manualToken}
      setManualToken={setManualToken}
      onSubmitManual={submitManual}
    />
  )
}
