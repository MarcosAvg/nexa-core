export function toIsoTimestamp(value: Date | string): string {
  return value instanceof Date
    ? value.toISOString()
    : new Date(value).toISOString()
}

export function toIsoTimestampOrNull(
  value: Date | string | null | undefined,
): string | null {
  if (value === null || value === undefined) return null
  return toIsoTimestamp(value)
}
