export const RESERVED_PLACEHOLDERS = [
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

export const PLACEHOLDER_LABELS: Record<string, string> = {
  nombre: 'Nombre',
  numEmpleado: 'No. empleado',
  dependencia: 'Unidad organizacional',
  folio: 'Folio del medio',
  tipo: 'Tipo de medio',
  fecha: 'Fecha',
  organizacion: 'Organización',
  ciudad: 'Ciudad',
  monto: 'Monto de reposición',
}

const PLACEHOLDER_SAMPLES: Record<string, string> = {
  nombre: 'Ana Pérez',
  numEmpleado: 'EMP-100',
  dependencia: 'Dirección General',
  folio: 'MED-001',
  tipo: 'Tarjeta RFID',
  fecha: '24 de diciembre de 2026',
  organizacion: 'Institución',
  ciudad: 'Monterrey',
  monto: '$300.00',
}

export function isReservedPlaceholder(key: string): boolean {
  return (RESERVED_PLACEHOLDERS as readonly string[]).includes(key)
}

export function templatePlaceholderKeys(content: string): string[] {
  const found = new Set<string>()
  for (const match of content.matchAll(/\{([a-zA-Z0-9_]+)\}/g)) {
    if (match[1]) found.add(match[1])
  }
  return [...found]
}

export function sampleParagraph(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
      return PLACEHOLDER_SAMPLES[key] ?? match
    })
}
