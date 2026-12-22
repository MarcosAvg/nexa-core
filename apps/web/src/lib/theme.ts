export type ColorMode = 'light' | 'dark' | 'system'
export type EffectiveMode = 'light' | 'dark'

export const COLOR_MODE_STORAGE_KEY = 'nexa-color-mode'

export function resolveColorMode(value: string | null): ColorMode {
  if (value === 'light' || value === 'dark' || value === 'system') return value
  return 'system'
}

export function resolveEffectiveMode(
  mode: ColorMode,
  systemDark: boolean,
): EffectiveMode {
  if (mode === 'system') return systemDark ? 'dark' : 'light'
  return mode
}

export function applyColorMode(
  element: HTMLElement,
  mode: EffectiveMode,
): void {
  element.classList.toggle('dark', mode === 'dark')
  element.style.colorScheme = mode
}
