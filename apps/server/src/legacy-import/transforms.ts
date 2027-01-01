import { createHash } from 'node:crypto'

export const RESPONSIVA_BG = {
  title: 'CARTA RESPONSIVA DE ENTREGA DE ACCESO',
  city: 'Monterrey, N.L.',
  timezone: 'America/Monterrey',
}

export function deterministicUuid(
  prefix: string,
  sourceId: string | number,
): string {
  const hash = createHash('sha1')
    .update(`nexa-legacy:${prefix}:${String(sourceId)}`)
    .digest()
  hash[6] = ((hash[6] ?? 0) & 0x0f) | 0x50
  hash[8] = ((hash[8] ?? 0) & 0x3f) | 0x80
  const hex = hash.subarray(0, 16).toString('hex')
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-')
}

const DAY_MAP: Record<string, number> = {
  lunes: 1,
  martes: 2,
  miercoles: 3,
  miércoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
  sábado: 6,
  domingo: 7,
}

export function mapScheduleDays(days: unknown): number[] {
  if (!Array.isArray(days)) return []
  const mapped = new Set<number>()
  for (const day of days) {
    const key = String(day ?? '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
    const value = DAY_MAP[key]
    if (value) mapped.add(value)
  }
  return [...mapped].sort((a, b) => a - b)
}

const COLOR_MAP: Record<string, string> = {
  sky: 'blue',
  indigo: 'violet',
  emerald: 'emerald',
  blue: 'blue',
  amber: 'amber',
  rose: 'rose',
  violet: 'violet',
  slate: 'slate',
}

export function mapMediaColor(color: unknown): string {
  return COLOR_MAP[String(color ?? '').toLowerCase()] ?? 'slate'
}

export function mapPersonStatus(status: unknown): string {
  if (status === 'blocked') return 'blocked'
  if (status === 'inactive' || status === 'baja') return 'terminated'
  return 'active'
}

export function parseTemplateContent(content: unknown): string {
  const raw = String(content ?? '').trim()
  try {
    const parsed: unknown = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed
        .map((paragraph) => String(paragraph ?? '').trim())
        .filter(Boolean)
        .join('\n\n')
    }
  } catch {
    // Already plain text.
  }
  return raw
}

export function cleanPhone(extension: unknown): string | null {
  const value = String(extension ?? '').trim()
  return value.length > 0 ? value : null
}

export function finalDeliveryPlan(input: {
  oldStatus: string
  responsivaStatus: string
  hasValidDocument: boolean
  hasActiveAssignment: boolean
}): 'pdf' | 'legacy' | 'assigned' | 'other' {
  if (input.oldStatus !== 'active' || !input.hasActiveAssignment) {
    return 'other'
  }
  if (input.hasValidDocument) return 'pdf'
  if (input.responsivaStatus === 'legacy') return 'legacy'
  return 'assigned'
}
