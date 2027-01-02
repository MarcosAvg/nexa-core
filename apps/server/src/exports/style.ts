export const EXPORT_FONT = 'Aptos'
export const EXPORT_BORDER = 'FFCBD5E1'
export const EXPORT_SEPARATOR = 'FF94A3B8'
export const EXPORT_FOREGROUND = 'FF1E293B'
export const EXPORT_CARD = 'FFFFFFFF'
export const EXPORT_TITLE_BG = 'FF1E293B'
export const EXPORT_META_BG = 'FFF8FAFC'
export const EXPORT_META_FG = 'FF334155'

export type ExportTone =
  'success' | 'warning' | 'danger' | 'info' | 'violet' | 'neutral'

export const TONE_STYLES: Record<ExportTone, { bg: string; fg: string }> = {
  success: { bg: 'FFD1FAE5', fg: 'FF065F46' },
  warning: { bg: 'FFFEF3C7', fg: 'FF92400E' },
  danger: { bg: 'FFFEE2E2', fg: 'FF991B1B' },
  info: { bg: 'FFE0F2FE', fg: 'FF075985' },
  violet: { bg: 'FFEDE9FE', fg: 'FF5B21B6' },
  neutral: { bg: 'FFF1F5F9', fg: 'FF334155' },
}

export type ExportTheme = { strong: string; fill: string }

export const EXPORT_THEMES = {
  personnel: { strong: 'FF1E40AF', fill: 'FFDBEAFE' },
  media: { strong: 'FF92400E', fill: 'FFFEF3C7' },
  deliveries: { strong: 'FF075985', fill: 'FFE0F2FE' },
  provisionalAccess: { strong: 'FF5B21B6', fill: 'FFEDE9FE' },
  imports: { strong: 'FF9D174D', fill: 'FFFFF1F2' },
  usage: { strong: 'FF0F766E', fill: 'FFCCFBF1' },
} satisfies Record<string, ExportTheme>

export type GroupTheme = { head: string; sub: string; fill: string }

const DEFAULT_GROUP_THEME: GroupTheme = {
  head: 'FFF1F5F9',
  sub: 'FF334155',
  fill: 'FFF8FAFC',
}

const GROUP_THEMES: GroupTheme[] = [
  { head: 'FFDBEAFE', sub: 'FF1E40AF', fill: 'FFEFF6FF' },
  { head: 'FFFEF3C7', sub: 'FF92400E', fill: 'FFFEFCE8' },
  { head: 'FFD1FAE5', sub: 'FF065F46', fill: 'FFF0FDF4' },
  { head: 'FFE0F2FE', sub: 'FF075985', fill: 'FFF0F9FF' },
  { head: 'FFEDE9FE', sub: 'FF5B21B6', fill: 'FFFAF5FF' },
  { head: 'FFFCE7F3', sub: 'FF9D174D', fill: 'FFFFF1F2' },
  { head: 'FFF1F5F9', sub: 'FF334155', fill: 'FFF8FAFC' },
]

export function groupThemeAt(index: number): GroupTheme {
  return GROUP_THEMES[index % GROUP_THEMES.length] ?? DEFAULT_GROUP_THEME
}

export function wrappedLineCount(text: string, maxChars: number): number {
  const limit = Math.max(1, Math.floor(maxChars))
  let lines = 1
  let current = 0
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const length = word.length
    if (current === 0) {
      lines += Math.max(0, Math.ceil(length / limit) - 1)
      current = length <= limit ? length : length % limit || limit
    } else if (current + 1 + length <= limit) {
      current += 1 + length
    } else {
      lines += 1 + Math.max(0, Math.ceil(length / limit) - 1)
      current = length <= limit ? length : length % limit || limit
    }
  }
  return lines
}

export function metaRowHeight(subtitle: string, totalWidth: number): number {
  const lines = wrappedLineCount(subtitle, Math.max(20, totalWidth * 0.95))
  return Math.min(60, Math.max(28, 16 + lines * 12))
}

export function exportSubtitle(input: {
  organizationName: string
  timezone: string
  count: number
  noun: string
  filters?: string[]
}): string {
  const generated = new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: input.timezone,
  }).format(new Date())
  const header = [
    'Nexa',
    input.organizationName,
    `Generado el ${generated}`,
    `${input.count} ${input.noun}`,
  ]
    .filter(Boolean)
    .join('  ·  ')
  const filters =
    input.filters && input.filters.length > 0
      ? `Filtros: ${input.filters.join(' | ')}`
      : ''
  return filters ? `${header}  ·  ${filters}` : header
}
