const VISIT_VERIFICATION_HOST = 'mioficina.nl.gob.mx'

const VISIT_PATH_RE =
  /^\/web\/RegistroVisitas\/VerificarVisita\/([A-Za-z0-9_-]+)\/?$/

/** Extrae el folio de una URL de verificación de Mi Oficina; null si no coincide. */
export function parseVisitQr(raw: string): string | null {
  const value = (raw ?? '').trim()
  if (!value) return null

  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }

  if (url.protocol !== 'https:') return null
  if (url.hostname.toLowerCase() !== VISIT_VERIFICATION_HOST) return null

  const match = url.pathname.match(VISIT_PATH_RE)
  if (!match) return null

  try {
    return decodeURIComponent(match[1] ?? '')
  } catch {
    return match[1] ?? null
  }
}
