export function effectiveExportMediaTypeIds(
  selected: string[] | null,
  allIds: string[],
): string[] {
  if (selected === null) return allIds
  return selected.filter((id) => allIds.includes(id))
}

export function toggleExportMediaTypeId(
  selected: string[],
  id: string,
): string[] {
  if (!selected.includes(id)) return [...selected, id]
  if (selected.length <= 1) return selected
  return selected.filter((item) => item !== id)
}
