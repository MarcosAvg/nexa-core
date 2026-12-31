function normalizeFilterText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function filterOptions<T extends { label: string }>(
  options: T[],
  query: string,
): T[] {
  const terms = normalizeFilterText(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return options
  return options.filter((option) => {
    const haystack = normalizeFilterText(option.label)
    return terms.every((term) => haystack.includes(term))
  })
}
