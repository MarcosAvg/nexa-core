export function isAccessOnlyModification(
  requestData: Record<string, unknown>,
): boolean {
  const keys = Object.keys(requestData)
  return keys.length === 1 && keys[0] === 'access'
}
