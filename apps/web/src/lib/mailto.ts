export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase()
}

export function isValidEmail(value: string): boolean {
  const email = value.trim()
  return (
    email.length > 0 &&
    email.length <= 254 &&
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
  )
}

export function buildMailtoUrl(input: {
  to: string
  subject: string
  body: string
}): string {
  const para = encodeURIComponent(normalizeEmail(input.to))
  const subject = encodeURIComponent(input.subject)
  const body = encodeURIComponent(input.body.replace(/\r?\n/g, '\r\n'))
  return `mailto:${para}?subject=${subject}&body=${body}`
}

export function buildAddressMailtoUrl(email: string): string {
  return `mailto:${encodeURIComponent(normalizeEmail(email))}`
}

export function buildBccMailtoUrl(emails: string[]): string {
  const unique = [...new Set(emails.map(normalizeEmail).filter(isValidEmail))]
  if (unique.length === 0) return ''
  return `mailto:?bcc=${unique.map(encodeURIComponent).join(',')}`
}

export function openMailto(input: {
  to: string
  subject: string
  body: string
}): void {
  window.location.href = buildMailtoUrl(input)
}

export function openAddressMailto(email: string): void {
  window.location.href = buildAddressMailtoUrl(email)
}

export function openBccMailto(emails: string[]): void {
  const url = buildBccMailtoUrl(emails)
  if (url) window.location.href = url
}
