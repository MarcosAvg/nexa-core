import { useEffect, useImperativeHandle, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent, Ref, RefObject } from 'react'

import { cn } from '@/lib/utils'
import {
  INITIAL_STROKE_WIDTH,
  fitStrokes,
  nextStrokeWidth,
  type CanvasSize,
  type Stroke,
  type StrokePoint,
} from '../domain/signature-geometry'
import {
  cropSignature,
  drawDot,
  drawSegment,
  pointFromSample,
  prepareCanvas,
  redrawCanvas,
  type PointerSample,
  type Position,
} from './signature-canvas'

export type SignaturePadHandle = {
  clear: () => void
}

type PadState = {
  drawing: boolean
  hasSignature: boolean
  pointerId: number | null
  pointerType: string
  lastPoint: StrokePoint | null
  lastMid: Position | null
  lastWidth: number
  strokes: Stroke[]
  current: Stroke | null
  size: CanvasSize
}

function createPadState(): PadState {
  return {
    drawing: false,
    hasSignature: false,
    pointerId: null,
    pointerType: '',
    lastPoint: null,
    lastMid: null,
    lastWidth: INITIAL_STROKE_WIDTH,
    strokes: [],
    current: null,
    size: { width: 0, height: 0 },
  }
}

function useCanvasResize(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  stateRef: RefObject<PadState>,
) {
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const width = Math.round(rect.width || 400)
      const height = Math.round(rect.height || 160)
      const state = stateRef.current
      if (state.drawing) return
      const previous = state.size
      if (
        previous.width > 0 &&
        (previous.width !== width || previous.height !== height)
      ) {
        state.strokes = fitStrokes(state.strokes, previous, { width, height })
      }
      state.size = { width, height }
      const context = prepareCanvas(canvas, state.size)
      if (context) redrawCanvas(context, canvas, state.strokes)
    }
    resize()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [canvasRef, stateRef])
}

function beginStroke(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  stateRef: RefObject<PadState>,
  event: ReactPointerEvent<HTMLCanvasElement>,
) {
  if (event.button !== 0) return
  const state = stateRef.current
  if (state.drawing) return
  const canvas = canvasRef.current
  const context = canvas?.getContext('2d')
  const point = canvas ? pointFromSample(canvas, event) : null
  if (!canvas || !context || !point) return
  canvas.setPointerCapture(event.pointerId)
  const width = nextStrokeWidth({
    last: null,
    x: point.x,
    y: point.y,
    time: point.time,
    pressure: event.pressure,
    pointerType: event.pointerType,
    lastWidth: INITIAL_STROKE_WIDTH,
  })
  const strokePoint: StrokePoint = { ...point, width }
  state.drawing = true
  state.pointerId = event.pointerId
  state.pointerType = event.pointerType
  state.lastPoint = strokePoint
  state.lastMid = { x: point.x, y: point.y }
  state.lastWidth = width
  state.current = { points: [strokePoint] }
  drawDot(context, strokePoint)
  event.preventDefault()
}

function appendSample(
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  state: PadState,
  sample: PointerSample,
) {
  const point = pointFromSample(canvas, sample)
  const { current, lastPoint: last, lastMid } = state
  if (!point || !current || !last || !lastMid) return
  const width = nextStrokeWidth({
    last,
    x: point.x,
    y: point.y,
    time: point.time,
    pressure: sample.pressure,
    pointerType: state.pointerType,
    lastWidth: state.lastWidth,
  })
  const strokePoint: StrokePoint = { ...point, width }
  const mid = {
    x: (last.x + strokePoint.x) / 2,
    y: (last.y + strokePoint.y) / 2,
  }
  drawSegment({
    context,
    start: lastMid,
    control: last,
    end: mid,
    width: last.width,
  })
  current.points.push(strokePoint)
  state.lastPoint = strokePoint
  state.lastMid = mid
  state.lastWidth = width
}

function collectSamples(native: PointerEvent): PointerSample[] {
  const coalesced =
    typeof native.getCoalescedEvents === 'function'
      ? native.getCoalescedEvents()
      : []
  if (coalesced.length === 0) return [native]
  const lastSample = coalesced[coalesced.length - 1]
  if (
    lastSample &&
    lastSample.clientX === native.clientX &&
    lastSample.clientY === native.clientY
  ) {
    return coalesced
  }
  return [...coalesced, native]
}

function continueStroke(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  stateRef: RefObject<PadState>,
  event: ReactPointerEvent<HTMLCanvasElement>,
) {
  const state = stateRef.current
  if (!state.drawing || event.pointerId !== state.pointerId) return
  event.preventDefault()
  const canvas = canvasRef.current
  const context = canvas?.getContext('2d')
  if (!canvas || !context) return
  for (const sample of collectSamples(event.nativeEvent)) {
    appendSample(canvas, context, state, sample)
  }
}

function finishStroke(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  stateRef: RefObject<PadState>,
  onChange: (base64: string | null) => void,
): boolean {
  const state = stateRef.current
  if (!state.drawing) return false
  state.drawing = false
  state.pointerId = null
  const canvas = canvasRef.current
  const context = canvas?.getContext('2d')
  const { current, lastPoint, lastMid } = state
  if (canvas && context && current && lastPoint && lastMid) {
    drawSegment({
      context,
      start: lastMid,
      control: lastPoint,
      end: { x: lastPoint.x, y: lastPoint.y },
      width: lastPoint.width,
    })
    state.strokes.push(current)
  }
  state.current = null
  state.lastPoint = null
  state.lastMid = null
  if (!canvas) return false
  const signature = cropSignature(canvas)
  if (!signature) return false
  state.hasSignature = true
  onChange(signature)
  return true
}

function clearStroke(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  stateRef: RefObject<PadState>,
  onChange: (base64: string | null) => void,
) {
  const canvas = canvasRef.current
  const state = stateRef.current
  if (canvas) {
    const context = canvas.getContext('2d')
    if (context) redrawCanvas(context, canvas, [])
  }
  state.drawing = false
  state.hasSignature = false
  state.pointerId = null
  state.lastPoint = null
  state.lastMid = null
  state.current = null
  state.strokes = []
  state.lastWidth = INITIAL_STROKE_WIDTH
  onChange(null)
}

export function SignaturePad({
  ref,
  onChange,
  disabled = false,
  expanded = false,
}: {
  ref?: Ref<SignaturePadHandle>
  onChange: (base64: string | null) => void
  disabled?: boolean
  expanded?: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef<PadState>(createPadState())
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])
  useCanvasResize(canvasRef, stateRef)
  useImperativeHandle(
    ref,
    () => ({
      clear: () => clearStroke(canvasRef, stateRef, onChangeRef.current),
    }),
    [],
  )
  const finish = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (stateRef.current.pointerId !== event.pointerId) return
    finishStroke(canvasRef, stateRef, onChangeRef.current)
  }
  return (
    <div
      className={cn(
        expanded ? 'flex min-h-0 flex-1 flex-col' : 'flex flex-col',
      )}
    >
      <canvas
        ref={canvasRef}
        width={600}
        height={256}
        aria-label="Firma de la persona"
        className={cn(
          expanded
            ? 'min-h-0 w-full flex-1 touch-none bg-white'
            : 'h-[38svh] min-h-56 w-full touch-none rounded-lg border bg-white sm:h-[50svh] sm:max-h-[460px]',
          disabled && 'pointer-events-none opacity-60',
        )}
        onPointerDown={(event) => {
          if (!disabled) beginStroke(canvasRef, stateRef, event)
        }}
        onPointerMove={(event) => {
          if (!disabled) continueStroke(canvasRef, stateRef, event)
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
      />
    </div>
  )
}
