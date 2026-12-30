export type StrokePoint = {
  x: number
  y: number
  time: number
  width: number
}

export type Stroke = { points: StrokePoint[] }

export type CanvasSize = { width: number; height: number }

export const INITIAL_STROKE_WIDTH = 2.5
const MIN_WIDTH = 1.2
const MAX_WIDTH = 3.5
const VELOCITY_FACTOR = 1.5
const WIDTH_SMOOTHING = 0.3

export function nextStrokeWidth(input: {
  last: StrokePoint | null
  x: number
  y: number
  time: number
  pressure: number
  pointerType: string
  lastWidth: number
}): number {
  const { last, x, y, time, pressure, pointerType, lastWidth } = input
  if (pointerType === 'pen' && pressure > 0 && pressure < 1) {
    const target = MIN_WIDTH + pressure * (MAX_WIDTH - MIN_WIDTH)
    return lastWidth * (1 - WIDTH_SMOOTHING) + target * WIDTH_SMOOTHING
  }
  if (!last) return (MIN_WIDTH + MAX_WIDTH) / 2
  const distance = Math.hypot(x - last.x, y - last.y)
  const elapsed = Math.max(1, time - last.time)
  const target = Math.max(
    MIN_WIDTH,
    MAX_WIDTH - (distance / elapsed) * VELOCITY_FACTOR,
  )
  return lastWidth * (1 - WIDTH_SMOOTHING) + target * WIDTH_SMOOTHING
}

export function fitTransform(
  previous: CanvasSize,
  next: CanvasSize,
): { scale: number; offsetX: number; offsetY: number } {
  if (
    previous.width <= 0 ||
    previous.height <= 0 ||
    next.width <= 0 ||
    next.height <= 0
  ) {
    return { scale: 1, offsetX: 0, offsetY: 0 }
  }
  const scale = Math.min(
    next.width / previous.width,
    next.height / previous.height,
  )
  return {
    scale,
    offsetX: (next.width - previous.width * scale) / 2,
    offsetY: (next.height - previous.height * scale) / 2,
  }
}

export function fitStrokes(
  strokes: Stroke[],
  previous: CanvasSize,
  next: CanvasSize,
): Stroke[] {
  const { scale, offsetX, offsetY } = fitTransform(previous, next)
  if (scale === 1 && offsetX === 0 && offsetY === 0) return strokes
  return strokes.map((stroke) => ({
    points: stroke.points.map((point) => ({
      ...point,
      x: offsetX + point.x * scale,
      y: offsetY + point.y * scale,
      width: point.width * scale,
    })),
  }))
}
