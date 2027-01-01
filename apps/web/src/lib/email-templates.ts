export type EmailTemplate = {
  subject: string
  body: string
}

export const QR_EMAIL_PLACEHOLDERS = [
  '{nombre}',
  '{motivo}',
  '{medio}',
  '{empleado}',
  '{unidad}',
  '{edificio}',
  '{fecha}',
  '{organizacion}',
  '{enlace}',
] as const

export const RESPONSIVA_EMAIL_PLACEHOLDERS = [
  '{nombre}',
  '{tipo}',
  '{folio}',
  '{empleado}',
  '{unidad}',
  '{fecha}',
  '{organizacion}',
] as const

export function renderEmailTemplate(
  template: EmailTemplate,
  values: Record<string, string | null | undefined>,
): EmailTemplate {
  const replace = (text: string) =>
    text.replace(/\{(\w+)\}/g, (match, key: string) => {
      if (!Object.prototype.hasOwnProperty.call(values, key)) return match
      return String(values[key] ?? '')
    })
  return {
    subject: replace(template.subject),
    body: replace(template.body),
  }
}

export function formatTemplateDate(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'medium',
    timeZone: timezone,
  }).format(new Date(iso))
}
