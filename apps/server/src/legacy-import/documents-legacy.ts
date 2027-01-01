import { sql } from 'drizzle-orm'

import type { Actor } from '../auth/authorization.js'
import type { Executor } from '../db/client.js'
import { validOldDocuments, type LegacyRow } from './analysis.js'
import { isoDate } from './documents-helpers.js'
import { loadRows, type ProgressReporter } from './store.js'
import { deterministicUuid } from './transforms.js'

export type LegacyCandidate = {
  assignment: LegacyRow
  mediaId: string
  personId: string
}

export function collectLegacyCandidates(
  assignments: LegacyRow[],
  media: Map<string, LegacyRow>,
  validKeys: Set<string>,
): LegacyCandidate[] {
  const candidates: LegacyCandidate[] = []
  for (const assignment of assignments) {
    if (assignment.status !== 'active' || assignment.access_media_id == null) {
      continue
    }
    const mediaId = String(assignment.access_media_id)
    const personId = String(assignment.person_id)
    const oldMedia = media.get(mediaId)
    if (!oldMedia || oldMedia.status !== 'active') continue
    if (validKeys.has(`${mediaId}:${personId}`)) continue
    if (String(oldMedia.responsiva_status ?? '') !== 'legacy') continue
    candidates.push({ assignment, mediaId, personId })
  }
  return candidates
}

export async function documentTotals(tx: Executor): Promise<{
  pdfTotal: number
  legacyTotal: number
}> {
  const assignments = await loadRows(tx, 'access_assignments')
  const media = new Map(
    (await loadRows(tx, 'access_media')).map((row) => [String(row.id), row]),
  )
  const documents = await loadRows(tx, 'signed_documents')
  const validDocs = validOldDocuments(documents, assignments)
  const validKeys = new Set(
    validDocs.map(
      (doc) => `${String(doc.access_media_id)}:${String(doc.person_id)}`,
    ),
  )
  return {
    pdfTotal: validDocs.length,
    legacyTotal: collectLegacyCandidates(assignments, media, validKeys).length,
  }
}

type LegacyDocumentInput = {
  tx: Executor
  actor: Actor
  assignment: LegacyRow
  mediaId: string
  personId: string
}

async function insertLegacyDocument(
  input: LegacyDocumentInput,
): Promise<boolean> {
  const { tx, actor } = input
  const assignmentId = String(input.assignment.id)
  const docId = deterministicUuid('legacy-document', assignmentId)
  const assignedAt = isoDate(input.assignment.assigned_at)
  const inserted = await tx.execute(sql`
    insert into public.signed_documents (
      id, person_id, access_media_id, assignment_id, kind,
      template_id, template_version, content, legal_snapshot,
      file_path, file_sha256, signed_at, recorded_by, created_at
    ) values (
      ${docId}, ${input.personId}, ${input.mediaId}, ${assignmentId}, 'legacy',
      null, null, ${JSON.stringify({ legacy: true, source: 'responsiva_status' })}::jsonb,
      null, null, null, ${assignedAt}::timestamptz, ${actor.id},
      ${assignedAt}::timestamptz
    )
    on conflict (id) do nothing returning id
  `)
  if ((inserted.rowCount ?? 0) > 0) {
    await tx.execute(sql`
      update public.media_assignments
      set delivered_at = coalesce(delivered_at, ${assignedAt}::timestamptz)
      where id = ${assignmentId}
    `)
    await tx.execute(sql`
      update public.access_media set status = 'delivered'
      where id = ${input.mediaId} and status = 'assigned'
    `)
  }
  return (inserted.rowCount ?? 0) > 0
}

export async function createLegacyDocuments(
  tx: Executor,
  actor: Actor,
  candidates: LegacyCandidate[],
  onProgress?: ProgressReporter,
): Promise<{ legacyDocuments: number; deliveredLegacy: number }> {
  let legacyDocuments = 0
  for (const [index, candidate] of candidates.entries()) {
    const created = await insertLegacyDocument({
      tx,
      actor,
      assignment: candidate.assignment,
      mediaId: candidate.mediaId,
      personId: candidate.personId,
    })
    if (created) legacyDocuments += 1
    await onProgress?.(index + 1)
  }
  return { legacyDocuments, deliveredLegacy: legacyDocuments }
}
