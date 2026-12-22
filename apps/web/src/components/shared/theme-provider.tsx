import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'

import {
  applyColorMode,
  COLOR_MODE_STORAGE_KEY,
  resolveColorMode,
  resolveEffectiveMode,
  type ColorMode,
} from '@/lib/theme'
import { ThemeContext } from './theme-context'

function initialMode(): ColorMode {
  if (typeof window === 'undefined') return 'system'
  try {
    return resolveColorMode(window.localStorage.getItem(COLOR_MODE_STORAGE_KEY))
  } catch {
    return 'system'
  }
}

function systemPrefersDark(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  )
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ColorMode>(initialMode)
  const [systemDark, setSystemDark] = useState(systemPrefersDark)

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) =>
      setSystemDark(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const effectiveMode = resolveEffectiveMode(mode, systemDark)
  useLayoutEffect(() => {
    applyColorMode(document.documentElement, effectiveMode)
  }, [effectiveMode])

  const setMode = useCallback((next: ColorMode) => {
    setModeState(next)
    try {
      window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, next)
    } catch {
      // Sin almacenamiento disponible: el cambio aplica solo a esta sesión.
    }
  }, [])

  const value = useMemo(() => ({ mode, setMode }), [mode, setMode])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
