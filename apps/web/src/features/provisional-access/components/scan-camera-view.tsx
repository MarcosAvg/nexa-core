import { AlertTriangle, Camera, RefreshCw } from 'lucide-react'
import { useEffect, useState, type RefObject } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function ScanGuide() {
  return (
    <div className="pointer-events-none absolute inset-2 rounded-xl border border-white/50">
      <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 animate-pulse bg-success/90" />
    </div>
  )
}

function CameraPlaceholder({
  error,
  onRetry,
}: {
  error: string
  onRetry: () => void
}) {
  if (error) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-slate-300">
        <AlertTriangle aria-hidden="true" className="size-7 text-warning" />
        <span className="max-w-xs text-xs">{error}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11"
          onClick={onRetry}
        >
          <RefreshCw aria-hidden="true" />
          Reintentar cámara
        </Button>
      </div>
    )
  }
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-slate-300">
      <Camera aria-hidden="true" className="size-8" />
      <span className="text-xs">Preparando cámara...</span>
    </div>
  )
}

function ProcessingOverlay() {
  return (
    <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-slate-900/80 p-3 text-xs text-white backdrop-blur">
      <RefreshCw aria-hidden="true" className="size-4 animate-spin" />
      Validando QR y generando registro...
    </div>
  )
}

export function ScanCameraView({
  videoRef,
  error,
  processing,
  showGuide,
  onRetry,
}: {
  videoRef: RefObject<HTMLVideoElement | null>
  error: string
  processing: boolean
  showGuide: boolean
  onRetry: () => void
}) {
  const [ready, setReady] = useState(false)
  const [ratio, setRatio] = useState<number | null>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    function updateRatio() {
      if (video && video.videoWidth > 0 && video.videoHeight > 0) {
        setRatio(video.videoWidth / video.videoHeight)
      }
    }
    updateRatio()
    video.addEventListener('loadedmetadata', updateRatio)
    video.addEventListener('playing', updateRatio)
    video.addEventListener('resize', updateRatio)
    return () => {
      video.removeEventListener('loadedmetadata', updateRatio)
      video.removeEventListener('playing', updateRatio)
      video.removeEventListener('resize', updateRatio)
    }
  }, [videoRef])

  return (
    <div
      className="relative mx-auto flex w-full items-center justify-center overflow-hidden rounded-xl bg-slate-900"
      style={{ aspectRatio: String(ratio ?? 4 / 3) }}
    >
      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        className={cn('h-full w-full object-contain', !ready && 'opacity-0')}
        onPlaying={() => setReady(true)}
      />
      {!ready ? <CameraPlaceholder error={error} onRetry={onRetry} /> : null}
      {ready && showGuide ? <ScanGuide /> : null}
      {processing ? <ProcessingOverlay /> : null}
    </div>
  )
}
