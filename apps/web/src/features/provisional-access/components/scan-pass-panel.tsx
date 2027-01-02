import { RefreshCw, ScanLine } from 'lucide-react'
import { useState, type RefObject } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import {
  buildingFloors,
  resolveFloorId,
  type LocationValue,
} from '../domain/entry-form'
import type { ScanFeedback } from '../domain/scan-feedback'
import { useQrCamera } from '../hooks/use-qr-camera'
import { useScanPassController } from '../hooks/use-scan-pass'
import type { ProvisionalOptions } from '../schemas'
import { EntryLocationFields } from './entry-location-fields'
import { ScanCameraView } from './scan-camera-view'
import { ScanSidePanel } from './scan-side-panel'

const BUILDING_STORAGE_KEY = 'nexa:provisional-access:building'
const FLOOR_STORAGE_KEY = 'nexa:provisional-access:floor'

function readStored(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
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
  location: LocationValue
  onLocationChange: (value: LocationValue) => void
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
          <div className="min-w-64">
            <EntryLocationFields
              buildings={props.buildings}
              value={props.location}
              onChange={props.onLocationChange}
              idPrefix="scan"
            />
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

function useLocationSelection(buildings: ProvisionalOptions['buildings']) {
  const [storedBuilding, setStoredBuilding] = useState(() =>
    readStored(BUILDING_STORAGE_KEY),
  )
  const [storedFloor, setStoredFloor] = useState(() =>
    readStored(FLOOR_STORAGE_KEY),
  )
  const building = resolveBuilding(buildings, storedBuilding)
  const selected = buildings.find((item) => item.id === building)
  const floors = buildingFloors(selected)
  const floor = resolveFloorId(floors, storedFloor)
  function changeLocation(value: LocationValue) {
    setStoredBuilding(value.buildingId)
    writeStored(BUILDING_STORAGE_KEY, value.buildingId)
    setStoredFloor(value.floorId)
    writeStored(FLOOR_STORAGE_KEY, value.floorId)
  }
  return {
    building,
    floor,
    location: { buildingId: building, floorId: floor },
    changeLocation,
  }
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
  location: LocationValue
  onLocationChange: (value: LocationValue) => void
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
        location={props.location}
        onLocationChange={props.onLocationChange}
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

function useManualToken(scanToken: (raw: string) => void) {
  const [manualToken, setManualToken] = useState('')
  function submitManual() {
    const token = manualToken.trim()
    if (!token) return
    setManualToken('')
    scanToken(token)
  }
  return { manualToken, setManualToken, submitManual }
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
  const { building, floor, location, changeLocation } =
    useLocationSelection(buildings)
  const controller = useScanPassController({
    building,
    floor,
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
  const { manualToken, setManualToken, submitManual } = useManualToken(
    controller.scanToken,
  )

  return (
    <ScanPanelContent
      buildings={buildings}
      location={location}
      onLocationChange={changeLocation}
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
