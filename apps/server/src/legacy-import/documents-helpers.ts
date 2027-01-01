export function isoDate(value: unknown, fallback = new Date()): string {
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
  }
  if (value instanceof Date) return value.toISOString()
  return fallback.toISOString()
}

export function decodeOldSignature(value: unknown): Buffer | undefined {
  const text = String(value ?? '').trim()
  if (!text) return undefined
  const base64 = text.includes(',') ? text.slice(text.indexOf(',') + 1) : text
  const buffer = Buffer.from(base64, 'base64')
  const isPng =
    buffer.length >= 4 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  return isPng ? buffer : undefined
}

export function contentObject(value: unknown): Record<string, unknown> {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return {}
}
