export const VISIT_VERIFICATION_API_BASE =
  'https://mioficina.nl.gob.mx/ws/api/RegistroVisitas/Verificar/'

type VisitVerificationFields = {
  visitorName?: string | null
  entity?: string | null
  reason?: string | null
  location?: string | null
  floor?: string | null
  date?: string | null
  time?: string | null
  folio?: string | null
  companions?: number | null
  registeredBy?: string | null
}

export type VisitVerificationResult = {
  status: 'accepted' | 'rejected' | 'not_found' | 'invalid_response'
  fields: VisitVerificationFields
  message?: string
}

function toText(value: unknown): string | null {
  if (value === null || value === undefined) return null
  const text = String(value).trim()
  return text ? text : null
}

function normalizeDate(value: unknown): string | null {
  const text = toText(value)
  if (!text) return null
  const datePart = text.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart : text
}

function normalizeTime(value: unknown): string | null {
  const text = toText(value)
  if (!text) return null
  return text.length >= 5 ? text.slice(0, 5) : text
}

function normalizeCompanions(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function mapFields(
  record: Record<string, unknown>,
  folio: string,
): VisitVerificationFields {
  return {
    visitorName: toText(record.nombreUsuario),
    entity: toText(record.nombre),
    reason: toText(record.motivoVisita),
    location: toText(record.ubicacion),
    floor: toText(record.piso),
    date: normalizeDate(record.fecha),
    time: normalizeTime(record.hora),
    folio: toText(record.folio) ?? folio,
    companions: normalizeCompanions(record.acompanantes),
    registeredBy: toText(record.registra),
  }
}

function invalidResponse(
  folio: string,
  message: string,
): VisitVerificationResult {
  return {
    status: 'invalid_response',
    fields: { folio },
    message,
  }
}

export function mapVisitVerificationResponse(
  payload: unknown,
  folio: string,
): VisitVerificationResult {
  if (!Array.isArray(payload)) {
    return invalidResponse(
      folio,
      'El servicio externo devolvió una respuesta inesperada.',
    )
  }
  if (payload.length === 0) return { status: 'not_found', fields: { folio } }
  const record = payload[0] as Record<string, unknown> | null
  if (!record || typeof record !== 'object') {
    return invalidResponse(
      folio,
      'El servicio externo devolvió una respuesta inesperada.',
    )
  }
  const valid =
    record.valido === true ||
    record.valido === 1 ||
    record.valido === '1' ||
    record.valido === 'true'
  return {
    status: valid ? 'accepted' : 'rejected',
    fields: mapFields(record, folio),
  }
}
