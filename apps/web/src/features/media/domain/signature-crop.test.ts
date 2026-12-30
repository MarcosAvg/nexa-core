import { expect, it } from 'vitest'

import { findInkBounds } from './signature-crop'

function pixels(width: number, height: number, marks: Array<[number, number]>) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (const [x, y] of marks) {
    data[(y * width + x) * 4 + 3] = 255
  }
  return data
}

it('encuentra el rectángulo que contiene la tinta', () => {
  const data = pixels(6, 5, [
    [1, 1],
    [4, 1],
    [2, 3],
    [4, 3],
  ])
  expect(findInkBounds(data, 6, 5)).toEqual({
    minX: 1,
    minY: 1,
    maxX: 4,
    maxY: 3,
  })
})

it('ignora píxeles casi transparentes y devuelve null sin tinta', () => {
  const faint = new Uint8ClampedArray(4 * 4 * 4)
  faint[3] = 8
  expect(findInkBounds(faint, 4, 4)).toBeNull()
})
