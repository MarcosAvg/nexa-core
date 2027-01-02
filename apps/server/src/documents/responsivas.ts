import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import {
  loadScope,
  mediaInScope,
  personnelInScope,
} from '../authorization/scope.js'
import type { Database, Executor } from '../db/client.js'
import type { FileStore, StoredFile } from '../files/store.js'
import { notifyScopeManagers } from '../notifications/emit.js'
import { requireDeliverable, type AssignmentRow } from './assignment-access.js'
import { decodePdf, decodeSignature } from './encoding.js'
import { buildResponsivaPdf, prepareResponsiva } from './generated.js'
import {
  toSignedDocumentDto,
  type SignedDocumentRow,
  type SignedDocumentSummaryDto,
} from './list.js'
import type {
  GeneratedResponsivaInput,
  UploadedResponsivaInput,
} from './schemas.js'

type DocumentData = {
  kind: 'generated' | 'uploaded'
  templateId: string | null
  templateVersion: number | null
  content: Record<string, unknown>
  legalSnapshot: string | null
  signedAt: string | null
}

type DeliverInput = {
  actor: Actor
  assignment: AssignmentRow
  stored: StoredFile
  document: DocumentData
}

async function createDocumentRecord(
  tx: Executor,
  input: DeliverInput,
): Promise<string> {
  const { actor, assignment, stored, document } = input
  const created = await tx.execute(sql`
    insert into public.signed_documents (
      person_id, access_media_id, assignment_id, kind, template_id,
      template_version, content, legal_snapshot, file_path, file_sha256,
      signed_at, recorded_by
    ) values (
      ${assignment.person_id},
      ${assignment.media_id},
      ${assignment.assignment_id},
      ${document.kind},
      ${document.templateId},
      ${document.templateVersion},
      ${JSON.stringify(document.content)}::jsonb,
      ${document.legalSnapshot},
      ${stored.path},
      ${stored.sha256},
      coalesce(${document.signedAt}::timestamptz, now()),
      ${actor.id}
    ) returning id
  `)
  const documentId = (created.rows[0] as { id: string }).id
  await tx.execute(sql`
    update public.media_assignments
    set delivered_at = coalesce(delivered_at, now())
    where id = ${assignment.assignment_id}
  `)
  await tx.execute(sql`
    update public.access_media set status = 'delivered'
    where id = ${assignment.media_id}
  `)
  const action = await tx.execute(sql`
    insert into public.inventory_actions (
      action_type, actor_id, target_media_id, payload
    ) values (
      'delivery', ${actor.id}, ${assignment.media_id},
      ${JSON.stringify({ assignmentId: assignment.assignment_id, signedDocumentId: documentId })}::jsonb
    ) returning id
  `)
  const actionId = (action.rows[0] as { id: string }).id
  await recordAudit(tx, {
    actorId: actor.id,
    entityType: 'signed_document',
    entityId: documentId,
    action: 'created',
    data: {
      assignmentId: assignment.assignment_id,
      kind: document.kind,
      fileSha256: stored.sha256,
    },
    inventoryActionId: actionId,
  })
  return documentId
}

async function notifyResponsiva(
  tx: Executor,
  input: {
    actor: Actor
    assignment: AssignmentRow
    documentId: string
  },
): Promise<void> {
  const { actor, assignment, documentId } = input
  const target = {
    buildingId: assignment.building_id,
    baseFloorId: assignment.base_floor_id,
    organizationalUnitId: assignment.organizational_unit_id,
  }
  await notifyScopeManagers(tx, {
    actorId: actor.id,
    capability: 'media.manage',
    eventType: 'responsiva.registered',
    resourceType: 'signed_document',
    resourceId: documentId,
    matches: (scope) =>
      mediaInScope(scope, assignment.type_buildings ?? [], target) ||
      personnelInScope(scope, target),
  })
}

async function loadDocumentDto(
  tx: Executor,
  documentId: string,
): Promise<SignedDocumentSummaryDto> {
  const loaded = await tx.execute(sql`
    select sd.id, sd.person_id, sd.access_media_id, sd.assignment_id,
      sd.kind, sd.template_id, sd.template_version, sd.content,
      sd.signed_at, sd.recorded_by, sd.created_at,
      p.first_name, p.last_name, p.email, p.employee_number,
      ou.name as organizational_unit_name,
      am.identifier as media_identifier, mt.name as media_type_name
    from public.signed_documents sd
    join public.personnel p on p.id = sd.person_id
    join public.access_media am on am.id = sd.access_media_id
    join public.media_types mt on mt.id = am.media_type_id
    join public.organizational_units ou on ou.id = p.organizational_unit_id
    where sd.id = ${documentId}
  `)
  const row = loaded.rows[0] as SignedDocumentRow | undefined
  if (!row) throw new Error('Signed document could not be loaded')
  return toSignedDocumentDto(row)
}

async function deliverDocument(
  db: Database,
  files: FileStore,
  input: DeliverInput,
): Promise<SignedDocumentSummaryDto> {
  try {
    return await db.transaction(async (tx) => {
      const documentId = await createDocumentRecord(tx, input)
      await notifyResponsiva(tx, {
        actor: input.actor,
        assignment: input.assignment,
        documentId,
      })
      return loadDocumentDto(tx, documentId)
    })
  } catch (error) {
    await files.remove(input.stored.path)
    throw error
  }
}

type GeneratedContext = {
  db: Database
  files: FileStore
  actor: Actor
  assignmentId: string
  input: GeneratedResponsivaInput
}

export async function createGeneratedResponsiva({
  db,
  files,
  actor,
  assignmentId,
  input,
}: GeneratedContext): Promise<SignedDocumentSummaryDto> {
  const scope = await loadScope(db, actor)
  const assignment = await requireDeliverable(db, scope, assignmentId)
  const prepared = await prepareResponsiva(db, files, assignment, input)
  const signature = decodeSignature(input.signaturePngBase64)
  const pdf = await buildResponsivaPdf(prepared, signature)
  const stored = await files.put('responsivas', pdf, 'pdf')
  return deliverDocument(db, files, {
    actor,
    assignment,
    stored,
    document: {
      kind: 'generated',
      templateId: prepared.template.id,
      templateVersion: prepared.template.version,
      content: prepared.values,
      legalSnapshot: prepared.legalSnapshot,
      signedAt: input.signedAt ?? null,
    },
  })
}

type UploadedContext = {
  db: Database
  files: FileStore
  actor: Actor
  assignmentId: string
  input: UploadedResponsivaInput
}

export async function createUploadedResponsiva({
  db,
  files,
  actor,
  assignmentId,
  input,
}: UploadedContext): Promise<SignedDocumentSummaryDto> {
  const scope = await loadScope(db, actor)
  const assignment = await requireDeliverable(db, scope, assignmentId)
  const pdf = decodePdf(input.contentBase64)
  const stored = await files.put('responsivas', pdf, 'pdf')
  return deliverDocument(db, files, {
    actor,
    assignment,
    stored,
    document: {
      kind: 'uploaded',
      templateId: null,
      templateVersion: null,
      content: { fileName: input.fileName },
      legalSnapshot: null,
      signedAt: input.signedAt ?? null,
    },
  })
}
