import { describe, expect, it } from 'vitest'

import { unreadCountLabel, unreadCountText } from './unread-badge'

describe('contador de notificaciones', () => {
  it('recorta los conteos grandes y conserva el valor real en la etiqueta', () => {
    expect(unreadCountText(4)).toBe('4')
    expect(unreadCountText(120)).toBe('99+')
    expect(unreadCountLabel(120)).toBe('120 notificaciones no leídas')
    expect(unreadCountLabel(0)).toBe('Notificaciones')
  })
})
