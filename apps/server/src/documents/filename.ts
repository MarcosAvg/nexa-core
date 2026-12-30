export type ResponsivaFileNameInput = {
  mediaTypeName: string
  lastName: string
  firstName: string
  organizationalUnitName: string
  mediaIdentifier: string | null
}

function sanitizeFileName(value: string): string {
  const withoutControls = Array.from(value)
    .filter((char) => char.charCodeAt(0) >= 32)
    .join('')
  return withoutControls
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function buildResponsivaFileName(
  input: ResponsivaFileNameInput,
): string {
  const type = input.mediaTypeName.trim()
  const typeLabel = type ? ` ${type}` : ''
  const personName = `${input.lastName} ${input.firstName}`.trim()
  const folio = input.mediaIdentifier?.trim() || 'Sin folio'
  return sanitizeFileName(
    `Responsiva${typeLabel} - ${personName} - [${input.organizationalUnitName}] - ${folio}.pdf`,
  )
}

export function contentDispositionHeader(fileName: string): string {
  const ascii = sanitizeFileName(fileName)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, '')
  return `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
}
