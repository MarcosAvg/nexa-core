export function coveragePercent(
  ready: number,
  required: number,
): number | null {
  if (required <= 0) return null
  return Math.round((ready / required) * 100)
}
