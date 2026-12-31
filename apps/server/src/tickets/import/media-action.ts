import { normalizeLookup } from './resolve.js'

export function mediaActionFrom(raw: string): {
  action: 'return' | 'retire' | null
  error: string | null
} {
  const value = normalizeLookup(raw)
  if (value === 'devolver' || value === 'return') {
    return { action: 'return', error: null }
  }
  if (value === 'retirar' || value === 'retire') {
    return { action: 'retire', error: null }
  }
  return {
    action: null,
    error: `Destino de medios desconocido "${raw.trim()}". Usa Devolver o Retirar`,
  }
}
