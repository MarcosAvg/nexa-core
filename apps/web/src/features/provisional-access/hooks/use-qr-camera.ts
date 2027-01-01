import jsQR from 'jsqr'
import { useEffect, useRef, useState } from 'react'

type QrDetector = {
  detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>>
}

type BarcodeDetectorCtor = {
  new (options: { formats: string[] }): QrDetector
  getSupportedFormats?: () => Promise<string[]>
}

type TrackCapabilities = {
  width?: { max?: number }
  height?: { max?: number }
}

type EngineInput = {
  video: HTMLVideoElement
  isPaused: () => boolean
  getOnCode: () => (value: string) => void
  onError: (message: string) => void
}

const MAX_DECODE_SIDE = 1600

function cameraErrorMessage(error: unknown): string {
  const name =
    typeof error === 'object' && error !== null && 'name' in error
      ? String(error.name)
      : ''
  if (name === 'NotAllowedError') {
    return 'Permiso de cámara denegado. Habilita la cámara en el navegador para escanear.'
  }
  if (name === 'NotFoundError') {
    return 'No se encontró una cámara disponible.'
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return 'Este navegador no permite usar la cámara. Verifica que la app esté en HTTPS.'
  }
  return 'No se pudo iniciar la cámara. Verifica que la app esté en HTTPS y que tengas permiso.'
}

async function createDetector(): Promise<QrDetector | null> {
  const ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor })
    .BarcodeDetector
  if (!ctor) return null
  try {
    if (ctor.getSupportedFormats) {
      const formats = await ctor.getSupportedFormats()
      if (!formats.includes('qr_code')) return null
    }
    return new ctor({ formats: ['qr_code'] })
  } catch {
    return null
  }
}

async function detectNative(
  video: HTMLVideoElement,
  detector: QrDetector,
): Promise<string | null | undefined> {
  try {
    const results = await detector.detect(video)
    return results[0]?.rawValue?.trim() || null
  } catch {
    return undefined
  }
}

function decodeJsQr(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): string | null {
  if (video.readyState < 2 || video.videoWidth <= 0) return null
  const scale = Math.min(
    1,
    MAX_DECODE_SIDE / Math.max(video.videoWidth, video.videoHeight),
  )
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return null
  context.drawImage(video, 0, 0, canvas.width, canvas.height)
  const image = context.getImageData(0, 0, canvas.width, canvas.height)
  return jsQR(image.data, image.width, image.height)?.data?.trim() || null
}

async function decodeRaw(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  detector: QrDetector | null,
): Promise<string | null> {
  if (detector) {
    const native = await detectNative(video, detector)
    if (native !== undefined) return native
  }
  return decodeJsQr(video, canvas)
}

async function applyNativeResolution(stream: MediaStream): Promise<void> {
  const track = stream.getVideoTracks()[0]
  if (!track?.getCapabilities) return
  try {
    const capabilities = track.getCapabilities() as TrackCapabilities
    const width = capabilities.width?.max
    const height = capabilities.height?.max
    if (!width || !height) return
    const settings = track.getSettings()
    if (settings.width === width && settings.height === height) return
    await track.applyConstraints({
      width: { ideal: width },
      height: { ideal: height },
    })
  } catch {
    // Se conserva la resolución inicial solicitada.
  }
}

class QrScannerEngine {
  private stream: MediaStream | null = null
  private timer: ReturnType<typeof setTimeout> | null = null
  private stopped = false
  private decoding = false
  private suppressed: string | null = null
  private detector: QrDetector | null = null
  private readonly canvas = document.createElement('canvas')
  private readonly input: EngineInput

  constructor(input: EngineInput) {
    this.input = input
  }

  async start(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      this.input.onError(cameraErrorMessage(null))
      return
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      })
      await applyNativeResolution(this.stream)
      if (this.stopped) {
        this.stopTracks()
        return
      }
      this.input.video.srcObject = this.stream
      await this.input.video.play()
      this.detector = await createDetector()
      this.schedule(300)
    } catch (error) {
      if (!this.stopped) this.input.onError(cameraErrorMessage(error))
    }
  }

  stop(): void {
    this.stopped = true
    if (this.timer) clearTimeout(this.timer)
    this.stopTracks()
    try {
      this.input.video.srcObject = null
    } catch {
      // ignore
    }
  }

  private stopTracks(): void {
    this.stream?.getTracks().forEach((track) => track.stop())
    this.stream = null
  }

  private schedule(delay: number): void {
    if (this.stopped) return
    this.timer = setTimeout(() => void this.scan(), delay)
  }

  private async scan(): Promise<void> {
    if (this.stopped) return
    if (this.input.isPaused() || this.decoding) {
      this.schedule(200)
      return
    }
    this.decoding = true
    try {
      const raw = await decodeRaw(this.input.video, this.canvas, this.detector)
      if (!raw) {
        this.suppressed = null
      } else if (raw !== this.suppressed && !this.input.isPaused()) {
        this.suppressed = raw
        this.input.getOnCode()(raw)
      }
    } catch {
      // frame inválido: seguir intentando
    } finally {
      this.decoding = false
    }
    if (!this.stopped) this.schedule(250)
  }
}

export type QrCameraOptions = {
  enabled: boolean
  paused: boolean
  onCode: (value: string) => void
}

export function useQrCamera({ enabled, paused, onCode }: QrCameraOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const onCodeRef = useRef(onCode)
  const pausedRef = useRef(paused)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    onCodeRef.current = onCode
  }, [onCode])

  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  useEffect(() => {
    if (!enabled) return
    const video = videoRef.current
    if (!video) return
    const engine = new QrScannerEngine({
      video,
      isPaused: () =>
        pausedRef.current || document.querySelector('[role="dialog"]') !== null,
      getOnCode: () => onCodeRef.current,
      onError: setError,
    })
    void engine.start()
    return () => engine.stop()
  }, [enabled, attempt])

  function retry() {
    setError('')
    setAttempt((value) => value + 1)
  }

  return { videoRef, error, retry }
}
