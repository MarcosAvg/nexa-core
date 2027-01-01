import type { DirectoryContact } from '../schemas'

export function contactFullName(
  contact: Pick<DirectoryContact, 'firstName' | 'lastName'>,
): string {
  return `${contact.firstName.trim()} ${contact.lastName.trim()}`.trim()
}

export function contactLocation(
  contact: Pick<DirectoryContact, 'buildingName' | 'baseFloorName'>,
): string {
  return `${contact.buildingName} · ${contact.baseFloorName}`
}

export function contactEmails(contacts: DirectoryContact[]): string[] {
  const emails = new Set<string>()
  for (const contact of contacts) {
    const email = contact.email?.trim().toLowerCase()
    if (email) emails.add(email)
  }
  return [...emails].sort()
}
