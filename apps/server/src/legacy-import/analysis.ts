export type LegacyRow = Record<string, unknown>

export function historicalBajaMediaIds(historyRows: LegacyRow[]): Set<string> {
  const ids = new Set<string>()
  for (const row of historyRows) {
    if (row.action !== 'REPLACE_OLD') continue
    const details = row.details
    const message =
      typeof details === 'object' && details !== null
        ? String((details as Record<string, unknown>).message ?? '')
        : ''
    if (message.includes('Baja Definitiva') && row.entity_id != null) {
      ids.add(String(row.entity_id))
    }
  }
  return ids
}

function assignmentKey(mediaId: unknown, personId: unknown): string {
  return `${String(mediaId)}:${String(personId)}`
}

export function validOldDocuments(
  documents: LegacyRow[],
  assignments: LegacyRow[],
): LegacyRow[] {
  const assignmentIds = new Set<string>()
  for (const assignment of assignments) {
    if (assignment.id == null) continue
    assignmentIds.add(
      assignmentKey(assignment.access_media_id, assignment.person_id),
    )
  }
  return documents.filter(
    (document) =>
      document.person_id != null &&
      document.access_media_id != null &&
      assignmentIds.has(
        assignmentKey(document.access_media_id, document.person_id),
      ),
  )
}
