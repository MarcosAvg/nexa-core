import { expect, it } from 'vitest'

import {
  fitStrokes,
  fitTransform,
  nextStrokeWidth,
  type Stroke,
} from './signature-geometry'

it('calcula el ancho por presión del lápiz y por velocidad del mouse', () => {
  const pen = nextStrokeWidth({
    last: null,
    x: 10,
    y: 10,
    time: 100,
    pressure: 0.8,
    pointerType: 'pen',
    lastWidth: 2.5,
  })
  expect(pen).toBeGreaterThan(2.5)

  const fast = nextStrokeWidth({
    last: { x: 0, y: 0, time: 0, width: 2.5 },
    x: 80,
    y: 0,
    time: 10,
    pressure: 0.5,
    pointerType: 'mouse',
    lastWidth: 2.5,
  })
  const slow = nextStrokeWidth({
    last: { x: 0, y: 0, time: 0, width: 2.5 },
    x: 2,
    y: 0,
    time: 10,
    pressure: 0.5,
    pointerType: 'mouse',
    lastWidth: 2.5,
  })
  expect(fast).toBeLessThan(slow)
})

it('escala los trazos proporcionalmente al cambiar de tamaño', () => {
  const strokes: Stroke[] = [
    {
      points: [
        { x: 10, y: 20, time: 0, width: 2 },
        { x: 30, y: 20, time: 1, width: 2 },
      ],
    },
  ]
  const transform = fitTransform(
    { width: 100, height: 100 },
    { width: 200, height: 300 },
  )
  expect(transform).toEqual({ scale: 2, offsetX: 0, offsetY: 50 })
  const fitted = fitStrokes(
    strokes,
    { width: 100, height: 100 },
    { width: 200, height: 300 },
  )
  expect(fitted[0]?.points[0]).toMatchObject({ x: 20, y: 90, width: 4 })
})
