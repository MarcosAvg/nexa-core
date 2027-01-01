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

const PRESERVED_ACRONYMS = new Set([
  'OIC',
  'DCBS',
  'SII',
  'SSA',
  'ATN',
  'SUSPE',
  'FIDEURB',
  'FASP',
  'UANL',
  'RH',
  'R.H',
  'RPBI',
  'PMO',
  'KONE',
  'NL',
  'FIDEPROES',
  'ISSSTELEON',
])

const PRESERVED_ABBREVIATIONS = new Set(['COORD', 'CTRL', 'C', '2DO', '3ERO'])

const NAME_PARTICLES = new Set([
  'de',
  'del',
  'la',
  'las',
  'los',
  'y',
  'e',
  'da',
  'das',
  'do',
  'dos',
  'van',
  'von',
])

function hasLowercaseLetter(value: string): boolean {
  return /\p{Ll}/u.test(value)
}

function capitalizeFirst(value: string): string {
  const letters = Array.from(value)
  if (letters.length === 0) return value
  const first = letters[0] ?? ''
  return `${first.toLocaleUpperCase('es-MX')}${letters.slice(1).join('')}`
}

function isPreservedToken(token: string): boolean {
  const upper = token.toUpperCase()
  const withoutTrailingDot = upper.replace(/\.+$/, '')
  return (
    PRESERVED_ACRONYMS.has(withoutTrailingDot) ||
    PRESERVED_ABBREVIATIONS.has(withoutTrailingDot)
  )
}

export function normalizePersonName(value: string): string {
  const trimmed = value.trim()
  if (!trimmed || hasLowercaseLetter(trimmed)) return trimmed
  let wordIndex = 0
  return trimmed.replace(/\p{L}+(?:\.[\p{L}]+)*\.?/gu, (token) => {
    const currentIndex = wordIndex
    wordIndex += 1
    if (currentIndex > 0 && NAME_PARTICLES.has(token.toLowerCase())) {
      return token.toLowerCase()
    }
    if (/^\p{L}{1,2}\.$/u.test(token) || /^\p{L}$/u.test(token)) {
      return token.toUpperCase()
    }
    return capitalizeFirst(token.toLowerCase())
  })
}

export function normalizeSentence(value: string): string {
  const trimmed = value.trim()
  if (!trimmed || hasLowercaseLetter(trimmed)) return trimmed
  let firstLetterHandled = false
  return trimmed.replace(
    /\p{L}[\p{L}0-9]*(?:\.[\p{L}0-9]+)*\.?|\d+[A-Za-zÁÉÍÓÚÜÑ]+/gu,
    (token) => {
      if (/^\d/u.test(token)) {
        if (!firstLetterHandled) firstLetterHandled = true
        return token.toUpperCase()
      }
      if (isPreservedToken(token)) {
        if (!firstLetterHandled) firstLetterHandled = true
        return token.toUpperCase()
      }
      const lowered = token.toLowerCase()
      if (!firstLetterHandled) {
        firstLetterHandled = true
        return capitalizeFirst(lowered)
      }
      return lowered
    },
  )
}
