import { useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { Button } from '@/components/ui/button'

type DrawingRef = { current: boolean }

function point(
  canvas: HTMLCanvasElement,
  event: ReactPointerEvent<HTMLCanvasElement>,
) {
  const rect = canvas.getBoundingClientRect()
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  }
}

function startDraw(
  canvas: HTMLCanvasElement | null,
  drawingRef: DrawingRef,
  event: ReactPointerEvent<HTMLCanvasElement>,
) {
  const context = canvas?.getContext('2d')
  if (!canvas || !context) return
  canvas.setPointerCapture(event.pointerId)
  drawingRef.current = true
  const p = point(canvas, event)
  context.beginPath()
  context.moveTo(p.x, p.y)
}

function moveDraw(
  canvas: HTMLCanvasElement | null,
  drawingRef: DrawingRef,
  event: ReactPointerEvent<HTMLCanvasElement>,
) {
  if (!drawingRef.current) return
  const context = canvas?.getContext('2d')
  if (!canvas || !context) return
  const p = point(canvas, event)
  context.lineTo(p.x, p.y)
  context.stroke()
}

function endDraw(
  canvas: HTMLCanvasElement | null,
  drawingRef: DrawingRef,
  onChange: (base64: string | null) => void,
) {
  if (!drawingRef.current) return
  drawingRef.current = false
  const dataUrl = canvas?.toDataURL('image/png') ?? ''
  onChange(dataUrl.split(',')[1] ?? null)
}

function clearCanvas(
  canvas: HTMLCanvasElement | null,
  onChange: (base64: string | null) => void,
) {
  const context = canvas?.getContext('2d')
  if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height)
  onChange(null)
}

export function SignaturePad({
  onChange,
}: {
  onChange: (base64: string | null) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef(false)
  useEffect(() => {
    const context = canvasRef.current?.getContext('2d')
    if (!context) return
    context.lineWidth = 2
    context.lineCap = 'round'
    context.strokeStyle = '#111111'
  }, [])
  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={canvasRef}
        width={400}
        height={160}
        aria-label="Firma de la persona"
        className="w-full touch-none rounded-lg border bg-white"
        onPointerDown={(event) =>
          startDraw(canvasRef.current, drawingRef, event)
        }
        onPointerMove={(event) =>
          moveDraw(canvasRef.current, drawingRef, event)
        }
        onPointerUp={() => endDraw(canvasRef.current, drawingRef, onChange)}
        onPointerLeave={() => endDraw(canvasRef.current, drawingRef, onChange)}
      />
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => clearCanvas(canvasRef.current, onChange)}
        >
          Limpiar firma
        </Button>
      </div>
    </div>
  )
}
