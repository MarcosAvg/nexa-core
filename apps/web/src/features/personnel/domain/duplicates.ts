import type { Personnel } from '../schemas'

export function normalizeName(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
}

export function findPossibleDuplicates(
  people: Personnel[],
  input: { firstName: string; lastName: string; excludeId?: string },
): Personnel[] {
  const firstName = normalizeName(input.firstName)
  const lastName = normalizeName(input.lastName)
  if (!firstName || !lastName) return []
  return people.filter(
    (person) =>
      person.id !== input.excludeId &&
      normalizeName(person.firstName) === firstName &&
      normalizeName(person.lastName) === lastName,
  )
}
