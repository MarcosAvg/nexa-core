import type { Executor } from '../db/client.js'
import type { AssignmentRow } from './assignment-access.js'
import { getInstanceSettings } from './settings.js'

const RESERVED_PLACEHOLDERS = [
  'nombre',
  'numEmpleado',
  'dependencia',
  'folio',
  'tipo',
  'fecha',
  'organizacion',
  'ciudad',
  'monto',
] as const

function isReservedPlaceholder(key: string): boolean {
  return (RESERVED_PLACEHOLDERS as readonly string[]).includes(key)
}

function formatLongDate(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: timezone,
  }).format(date)
}

export async function loadResponsivaValues(
  db: Executor,
  assignment: AssignmentRow,
  signedAt: string | null | undefined,
): Promise<Record<string, string>> {
  const settings = await getInstanceSettings(db)
  const date = signedAt ? new Date(signedAt) : new Date()
  return {
    nombre: `${assignment.first_name} ${assignment.last_name}`.trim(),
    numEmpleado: assignment.employee_number ?? '',
    dependencia: assignment.organizational_unit_name,
    folio: assignment.media_identifier ?? '',
    tipo: assignment.media_type_name,
    fecha: formatLongDate(date, settings.timezone),
    organizacion: settings.organizationName,
    ciudad: settings.city,
    monto: settings.replacementCost,
  }
}

export function templatePlaceholderKeys(content: string): string[] {
  const found = new Set<string>()
  for (const match of content.matchAll(/\{([a-zA-Z0-9_]+)\}/g)) {
    if (match[1]) found.add(match[1])
  }
  return [...found]
}

export function resolveResponsivaValues(
  templateContent: string,
  automatic: Record<string, string>,
  manual: Record<string, string>,
): Record<string, string> {
  const values: Record<string, string> = {}
  for (const key of templatePlaceholderKeys(templateContent)) {
    const value = isReservedPlaceholder(key)
      ? (automatic[key] ?? '')
      : (manual[key] ?? '')
    values[key] = value
  }
  return values
}
