import { normalizeLookup } from './resolve.js'

export type ReplacementReason = 'damage' | 'loss'

export function replacementReasonFrom(raw: string): {
  reason: ReplacementReason | null
  error: string | null
} {
  const value = normalizeLookup(raw)
  if (value === 'dano' || value === 'damage') {
    return { reason: 'damage', error: null }
  }
  if (value === 'perdida' || value === 'loss') {
    return { reason: 'loss', error: null }
  }
  return {
    reason: null,
    error: `Motivo de reposición desconocido "${raw.trim()}". Usa Daño o Pérdida`,
  }
}

export function replacementReasonLabel(reason: ReplacementReason): string {
  return reason === 'damage' ? 'Daño' : 'Pérdida'
}
