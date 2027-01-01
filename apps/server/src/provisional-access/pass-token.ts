const TOKEN_RE = /^[A-Za-z0-9_-]{40,128}$/

/** Accepts a raw opaque token or an app URL containing `?token=`/`?qr=`. */
export function extractPassToken(raw: string): string | null {
  const value = (raw ?? '').trim()
  if (!value) return null
  if (TOKEN_RE.test(value)) return value
  const match = value.match(/[?&](?:token|qr)=([^&#\s]+)/)
  if (!match) return null
  try {
    const decoded = decodeURIComponent(match[1] ?? '')
    return TOKEN_RE.test(decoded) ? decoded : null
  } catch {
    return null
  }
}
