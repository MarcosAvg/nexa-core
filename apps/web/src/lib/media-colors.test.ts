import { describe, expect, it } from 'vitest'

import { getMediaColor, MEDIA_COLORS } from './media-colors'

describe('colores de tipos de medio', () => {
  it('expone una paleta finita con identificadores únicos', () => {
    expect(new Set(MEDIA_COLORS.map((item) => item.id)).size).toBe(
      MEDIA_COLORS.length,
    )
  })

  it('resuelve un color conocido y usa gris como respaldo', () => {
    expect(getMediaColor('blue').id).toBe('blue')
    expect(getMediaColor('inventado').id).toBe('slate')
    expect(getMediaColor(null).id).toBe('slate')
  })
})
