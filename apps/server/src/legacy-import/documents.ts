import { sql } from 'drizzle-orm'

import { RESPONSIVA_TITLE } from '../documents/generated.js'
import { renderResponsivaPdf } from '../documents/pdf.js'
import type { Actor } from '../auth/authorization.js'
import type { Executor } from '../db/client.js'
import type { FileStore } from '../files/store.js'
import { validOldDocuments, type LegacyRow } from './analysis.js'
import { loadRows, type ProgressReporter } from './store.js'
import {
  collectLegacyCandidates,
  createLegacyDocuments,
  type LegacyCandidate,
} from './documents-legacy.js'
import { RESPONSIVA_BG } from './transforms.js'
import {
  contentObject,
  decodeOldSignature,
  isoDate,
} from './documents-helpers.js'

type Background = { buffer: Buffer; extension: 'png' | 'jpg' }
type DocumentContext = {
  tx: Executor
  actor: Actor
  files: FileStore
  templateVersion: Map<string, number>
  backgrounds: Map<string, Promise<Background | undefined>>
}

async function resolveBackground(
  context: DocumentContext,
  templateId: string | null,
): Promise<Background | undefined> {
  if (!templateId) return undefined
  const cached = context.backgrounds.get(templateId)
  if (cached) return cached
  const promise = (async () => {
    const result = await context.tx.execute(sql`
      select background_file_path from public.document_templates
      where id = ${templateId} limit 1
    `)
    const path = (
      result.rows[0] as { background_file_path: string | null } | undefined
    )?.background_file_path
    if (!path) return undefined
    return {
      buffer: await context.files.get(path),
      extension: path.toLowerCase().endsWith('.jpg')
        ? ('jpg' as const)
        : ('png' as const),
    }
  })()
  context.backgrounds.set(templateId, promise)
  return promise
}

async function createPdfForOldDocument(
  context: DocumentContext,
  document: LegacyRow,
  templateId: string | null,
): Promise<{ buffer: Buffer; content: Record<string, unknown> }> {
  const content = contentObject(document.content)
  const fecha = String(content.fecha ?? '').trim()
  const placeAndDate = fecha
    ? `${RESPONSIVA_BG.city} a ${fecha}`
    : RESPONSIVA_BG.city
  const legalSnapshot = String(document.legal_snapshot ?? '')
  const paragraphs = legalSnapshot
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
  const background = await resolveBackground(context, templateId)
  const buffer = await renderResponsivaPdf({
    title: RESPONSIVA_TITLE,
    placeAndDate,
    paragraphs,
    signaturePng: decodeOldSignature(document.signature),
    signerName: String(content.nombre ?? ''),
    background,
  })
  return { buffer, content }
}

async function insertOldDocument(
  context: DocumentContext,
  document: LegacyRow,
  assignment: LegacyRow,
): Promise<void> {
  const id = String(document.id)
  const templateId = document.template_id ? String(document.template_id) : null
  const pdf = await createPdfForOldDocument(context, document, templateId)
  const stored = await context.files.put('responsivas', pdf.buffer, 'pdf')
  const signedAt = isoDate(document.created_at)
  await context.tx.execute(sql`
    insert into public.signed_documents (
      id, person_id, access_media_id, assignment_id, kind,
      template_id, template_version, content, legal_snapshot,
      file_path, file_sha256, signed_at, recorded_by, created_at
    ) values (
      ${id}, ${String(document.person_id)}, ${String(document.access_media_id)},
      ${String(assignment.id)}, 'generated', ${templateId},
      ${templateId ? (context.templateVersion.get(templateId) ?? 1) : null},
      ${JSON.stringify(pdf.content)}::jsonb,
      ${String(document.legal_snapshot ?? '') || null},
      ${stored.path}, ${stored.sha256}, ${signedAt}::timestamptz,
      ${context.actor.id}, ${signedAt}::timestamptz
    )
    on conflict (id) do nothing
  `)
  await context.tx.execute(sql`
    update public.media_assignments
    set delivered_at = ${signedAt}::timestamptz
    where id = ${String(assignment.id)}
  `)
}

async function importSignedDocuments(
  context: DocumentContext,
  documents: LegacyRow[],
  assignmentsByKey: Map<string, LegacyRow>,
  onProgress?: ProgressReporter,
): Promise<{ imported: number; skipped: number }> {
  const existing = await context.tx.execute(sql`
    select id from public.signed_documents
  `)
  const existingIds = new Set(
    (existing.rows as Array<{ id: string }>).map((row) => row.id),
  )
  let imported = 0
  let skipped = 0
  let processed = 0
  for (const document of documents) {
    processed += 1
    if (existingIds.has(String(document.id))) {
      skipped += 1
      await onProgress?.(processed)
      continue
    }
    const assignment = assignmentsByKey.get(
      `${String(document.access_media_id)}:${String(document.person_id)}`,
    )
    if (!assignment) {
      skipped += 1
      await onProgress?.(processed)
      continue
    }
    await insertOldDocument(context, document, assignment)
    imported += 1
    await onProgress?.(processed)
  }
  return { imported, skipped }
}

async function markPdfDeliveries(tx: Executor): Promise<number> {
  const result = await tx.execute(sql`
    update public.access_media m
    set status = 'delivered'
    where m.status = 'assigned'
      and exists (
        select 1
        from public.media_assignments ma
        join public.signed_documents sd on sd.assignment_id = ma.id
        where ma.media_id = m.id and ma.ended_at is null
      )
    returning m.id
  `)
  if ((result.rowCount ?? 0) > 0) {
    await tx.execute(sql`
      update public.media_assignments ma
      set delivered_at = coalesce(
        ma.delivered_at,
        (select min(sd.signed_at) from public.signed_documents sd
         where sd.assignment_id = ma.id)
      )
      where ma.ended_at is null
        and exists (select 1 from public.signed_documents sd where sd.assignment_id = ma.id)
    `)
  }
  return result.rowCount ?? 0
}

type ImportDocumentsInput = {
  tx: Executor
  actor: Actor
  files: FileStore
  assignments: LegacyRow[]
  templates: LegacyRow[]
  documents: LegacyRow[]
  validDocs: LegacyRow[]
  legacyCandidates: LegacyCandidate[]
  onProgress?: ProgressReporter
}

async function runDocumentImport(input: ImportDocumentsInput): Promise<{
  imported: number
  skipped: number
  pdfDelivered: number
  legacy: { legacyDocuments: number; deliveredLegacy: number }
}> {
  const {
    tx,
    actor,
    files,
    assignments,
    templates,
    validDocs,
    legacyCandidates,
  } = input
  const assignmentsByKey = new Map(
    assignments.map((row) => [
      `${String(row.access_media_id)}:${String(row.person_id)}`,
      row,
    ]),
  )
  const templateVersion = new Map(
    templates.map((row) => [String(row.id), Number(row.version ?? 1)]),
  )
  const context: DocumentContext = {
    tx,
    actor,
    files,
    templateVersion,
    backgrounds: new Map(),
  }
  const report = async (pdf: number, legacy: number) => {
    await input.onProgress?.(pdf + legacy, {
      pdf: { processed: pdf, total: validDocs.length },
      legacy: { processed: legacy, total: legacyCandidates.length },
    })
  }
  const result = await importSignedDocuments(
    context,
    validDocs,
    assignmentsByKey,
    (processed) => report(processed, 0),
  )
  const legacy = await createLegacyDocuments(
    tx,
    actor,
    legacyCandidates,
    (processed) => report(validDocs.length, processed),
  )
  const pdfDelivered = await markPdfDeliveries(tx)
  return { ...result, legacy, pdfDelivered }
}

export async function importDocuments(
  tx: Executor,
  actor: Actor,
  files: FileStore,
  onProgress?: ProgressReporter,
): Promise<{ processed: number; details: Record<string, unknown> }> {
  const assignments = await loadRows(tx, 'access_assignments')
  const templates = await loadRows(tx, 'document_templates')
  const documents = await loadRows(tx, 'signed_documents')
  const validDocs = validOldDocuments(documents, assignments)
  const validKeys = new Set(
    validDocs.map(
      (doc) => `${String(doc.access_media_id)}:${String(doc.person_id)}`,
    ),
  )
  const media = new Map(
    (await loadRows(tx, 'access_media')).map((row) => [String(row.id), row]),
  )
  const legacyCandidates = collectLegacyCandidates(
    assignments,
    media,
    validKeys,
  )
  const result = await runDocumentImport({
    tx,
    actor,
    files,
    assignments,
    templates,
    documents,
    validDocs,
    legacyCandidates,
    onProgress,
  })
  return {
    processed: validDocs.length + legacyCandidates.length,
    details: {
      documentsImported: result.imported,
      documentsSkipped: result.skipped,
      orphanDocuments: documents.length - validDocs.length,
      pdfDelivered: result.pdfDelivered,
      ...result.legacy,
      pdf: { processed: validDocs.length, total: validDocs.length },
      legacy: {
        processed: legacyCandidates.length,
        total: legacyCandidates.length,
      },
    },
  }
}
