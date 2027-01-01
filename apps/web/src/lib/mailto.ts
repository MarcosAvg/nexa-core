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

export function openMailto(input: {
  to: string
  subject: string
  body: string
}): void {
  window.location.href = buildMailtoUrl(input)
}
