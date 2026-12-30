import { findInkBounds } from '../domain/signature-crop'
import type {
  CanvasSize,
  Stroke,
  StrokePoint,
} from '../domain/signature-geometry'

const STROKE_COLOR = '#111111'
const MAX_PIXELS = 16_000_000
const MIN_RENDER_SCALE = 2
const MAX_RENDER_SCALE = 3

export type Position = { x: number; y: number }

export type PointerSample = {
  clientX: number
  clientY: number
  pressure: number
  timeStamp: number
}

export function pointFromSample(
  canvas: HTMLCanvasElement,
  event: PointerSample,
): (Position & { time: number }) | null {
  const rect = canvas.getBoundingClientRect()
  const x = event.clientX - rect.left
  const y = event.clientY - rect.top
  if (x < 0 || y < 0 || x > rect.width || y > rect.height) return null
  return { x, y, time: event.timeStamp || Date.now() }
}

function renderScale(size: CanvasSize): number {
  const dpr = window.devicePixelRatio || 1
  const desired = Math.min(MAX_RENDER_SCALE, Math.max(dpr, MIN_RENDER_SCALE))
  const budget = Math.sqrt(MAX_PIXELS / Math.max(1, size.width * size.height))
  return Math.max(1, Math.min(desired, budget))
}

export function prepareCanvas(
  canvas: HTMLCanvasElement,
  size: CanvasSize,
): CanvasRenderingContext2D | null {
  const scale = renderScale(size)
  const width = Math.max(1, Math.round(size.width * scale))
  const height = Math.max(1, Math.round(size.height * scale))
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  const context = canvas.getContext('2d', { desynchronized: true })
  if (!context) return null
  context.setTransform(scale, 0, 0, scale, 0, 0)
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.strokeStyle = STROKE_COLOR
  context.fillStyle = STROKE_COLOR
  return context
}

export function drawDot(
  context: CanvasRenderingContext2D,
  point: StrokePoint,
): void {
  context.beginPath()
  context.arc(point.x, point.y, Math.max(point.width / 2, 0.5), 0, Math.PI * 2)
  context.fill()
}

export function drawSegment({
  context,
  start,
  control,
  end,
  width,
}: {
  context: CanvasRenderingContext2D
  start: Position
  control: Position
  end: Position
  width: number
}): void {
  context.lineWidth = width
  context.beginPath()
  context.moveTo(start.x, start.y)
  context.quadraticCurveTo(control.x, control.y, end.x, end.y)
  context.stroke()
}

function drawStroke(context: CanvasRenderingContext2D, stroke: Stroke): void {
  const first = stroke.points[0]
  if (!first) return
  drawDot(context, first)
  if (stroke.points.length < 2) return
  let last = first
  let lastMid: Position = { x: first.x, y: first.y }
  for (const point of stroke.points.slice(1)) {
    const mid = { x: (last.x + point.x) / 2, y: (last.y + point.y) / 2 }
    drawSegment({
      context,
      start: lastMid,
      control: last,
      end: mid,
      width: last.width,
    })
    last = point
    lastMid = mid
  }
  drawSegment({
    context,
    start: lastMid,
    control: last,
    end: { x: last.x, y: last.y },
    width: last.width,
  })
}

export function redrawCanvas(
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  strokes: Stroke[],
): void {
  context.save()
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.restore()
  for (const stroke of strokes) drawStroke(context, stroke)
}

export function cropSignature(canvas: HTMLCanvasElement): string | null {
  const maxSide = 1024
  const sampleScale = Math.min(
    1,
    maxSide / Math.max(canvas.width, canvas.height),
  )
  const sample = document.createElement('canvas')
  sample.width = Math.max(1, Math.round(canvas.width * sampleScale))
  sample.height = Math.max(1, Math.round(canvas.height * sampleScale))
  const sampleContext = sample.getContext('2d', { willReadFrequently: true })
  if (!sampleContext) return null
  sampleContext.drawImage(canvas, 0, 0, sample.width, sample.height)
  const image = sampleContext.getImageData(0, 0, sample.width, sample.height)
  const bounds = findInkBounds(image.data, sample.width, sample.height)
  if (!bounds) return null
  const rect = canvas.getBoundingClientRect()
  const backScale =
    rect.width > 0 ? canvas.width / rect.width : window.devicePixelRatio || 1
  const padding = Math.round(8 * backScale)
  const left = Math.max(0, Math.floor(bounds.minX / sampleScale) - padding)
  const top = Math.max(0, Math.floor(bounds.minY / sampleScale) - padding)
  const right = Math.min(
    canvas.width,
    Math.ceil((bounds.maxX + 1) / sampleScale) + padding,
  )
  const bottom = Math.min(
    canvas.height,
    Math.ceil((bounds.maxY + 1) / sampleScale) + padding,
  )
  const width = right - left
  const height = bottom - top
  if (width <= 0 || height <= 0) return null
  const output = document.createElement('canvas')
  output.width = width
  output.height = height
  const context = output.getContext('2d')
  if (!context) return null
  context.drawImage(canvas, left, top, width, height, 0, 0, width, height)
  return output.toDataURL('image/png').split(',')[1] ?? null
}
