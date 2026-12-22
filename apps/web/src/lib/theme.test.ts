import { describe, expect, it } from 'vitest'

import { applyColorMode, resolveColorMode, resolveEffectiveMode } from './theme'

describe('tema de la aplicación', () => {
  it('normaliza un modo desconocido a sistema', () => {
    expect(resolveColorMode(null)).toBe('system')
    expect(resolveColorMode('otro')).toBe('system')
    expect(resolveColorMode('dark')).toBe('dark')
    expect(resolveColorMode('light')).toBe('light')
  })

  it('resuelve el modo efectivo según el sistema', () => {
    expect(resolveEffectiveMode('system', true)).toBe('dark')
    expect(resolveEffectiveMode('system', false)).toBe('light')
    expect(resolveEffectiveMode('dark', false)).toBe('dark')
    expect(resolveEffectiveMode('light', true)).toBe('light')
  })

  it('aplica la clase dark y color-scheme al documento', () => {
    const element = document.createElement('html')
    applyColorMode(element, 'dark')
    expect(element.classList.contains('dark')).toBe(true)
    expect(element.style.colorScheme).toBe('dark')
    applyColorMode(element, 'light')
    expect(element.classList.contains('dark')).toBe(false)
    expect(element.style.colorScheme).toBe('light')
  })
})
