import {
  VISIT_VERIFICATION_API_BASE,
  mapVisitVerificationResponse,
  type VisitVerificationResult,
} from './visit-qr.js'

const REQUEST_TIMEOUT_MS = 12_000

type Fetcher = typeof fetch

function failure(folio: string, message: string): VisitVerificationResult {
  return { status: 'invalid_response', fields: { folio }, message }
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  )
}

/**
 * Consulta el servicio externo de Mi Oficina para verificar una visita.
 * Es de solo lectura: no escribe en la base ni genera registros.
 */
export async function verifyExternalVisit(
  folio: string,
  fetcher: Fetcher = fetch,
  timeoutMs: number = REQUEST_TIMEOUT_MS,
): Promise<VisitVerificationResult> {
  const cleanFolio = folio.trim()
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetcher(
      `${VISIT_VERIFICATION_API_BASE}${encodeURIComponent(cleanFolio)}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      },
    )
    if (!response.ok) {
      return failure(
        cleanFolio,
        `El servicio externo respondió con error (${response.status}).`,
      )
    }
    let payload: unknown
    try {
      payload = await response.json()
    } catch {
      return failure(
        cleanFolio,
        'El servicio externo devolvió una respuesta que no se pudo leer.',
      )
    }
    return mapVisitVerificationResponse(payload, cleanFolio)
  } catch (error) {
    return failure(
      cleanFolio,
      isAbortError(error)
        ? 'El servicio externo tardó demasiado en responder.'
        : 'No se pudo consultar el servicio externo. Verifica tu conexión.',
    )
  } finally {
    clearTimeout(timeout)
  }
}
