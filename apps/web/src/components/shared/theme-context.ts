import { createContext, useContext } from 'react'

import type { ColorMode } from '@/lib/theme'

export type ThemeContextValue = {
  mode: ColorMode
  setMode: (mode: ColorMode) => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme debe usarse dentro de <ThemeProvider>')
  return value
}
