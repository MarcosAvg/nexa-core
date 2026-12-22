import { AppError } from '../http/errors.js'

export function decodeSignature(value: string): Buffer {
  const buffer = Buffer.from(value, 'base64')
  if (
    buffer.length < 8 ||
    buffer[0] !== 0x89 ||
    buffer[1] !== 0x50 ||
    buffer[2] !== 0x4e ||
    buffer[3] !== 0x47
  ) {
    throw new AppError(422, 'invalid_signature', 'La firma no es un PNG válido')
  }
  return buffer
}

export function decodePdf(value: string): Buffer {
  const buffer = Buffer.from(value, 'base64')
  if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new AppError(422, 'invalid_pdf', 'El archivo no es un PDF válido')
  }
  return buffer
}

export function renderLegalText(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    return Object.prototype.hasOwnProperty.call(values, key)
      ? (values[key] ?? match)
      : match
  })
}
